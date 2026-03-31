// TEMPORARY: Create admin account endpoint
// Use this once to create a new admin, then delete this file for security
// Call: POST /api/admin/create-admin with { "email": "admin@example.com", "full_name": "Admin Name", "password": "YourPassword123!" }

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { isProdEnv, requireAdminUser } from '@/lib/auth/require-admin'

const createAdminSchema = z.object({
    email: z.string().email('Invalid email address'),
    full_name: z.string().min(2, 'Name must be at least 2 characters'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
})

export async function POST(request: Request) {
    try {
        if (isProdEnv()) {
            return NextResponse.json(
                { success: false, error: 'This endpoint is disabled in production.' },
                { status: 403 }
            )
        }
        const adminCheck = await requireAdminUser()
        if (!adminCheck.ok) {
            return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status })
        }

        const body = await request.json()
        const { email, full_name, password } = createAdminSchema.parse(body)

        const supabase = createServiceRoleClient()

        // Check if admin already exists
        const { data: existingAdmin } = await supabase
            .from('admins')
            .select('id, email')
            .eq('email', email.toLowerCase())
            .single()

        if (existingAdmin) {
            return NextResponse.json(
                { success: false, error: 'Admin with this email already exists. Use /api/admin/reset-password instead.' },
                { status: 400 }
            )
        }

        // Create user in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: email.toLowerCase(),
            password: password,
            email_confirm: true,
        })

        if (authError) {
            console.error('Error creating auth user:', authError)
            return NextResponse.json(
                { success: false, error: `Failed to create auth user: ${authError.message}` },
                { status: 500 }
            )
        }

        if (!authData.user) {
            return NextResponse.json(
                { success: false, error: 'Failed to create auth user' },
                { status: 500 }
            )
        }

        // Insert into admins table
        const { data: admin, error: dbError } = await supabase
            .from('admins')
            .insert({
                id: authData.user.id,
                email: email.toLowerCase(),
                full_name: full_name,
            })
            .select()
            .single()

        if (dbError) {
            // If admin insert fails, try to clean up auth user
            await supabase.auth.admin.deleteUser(authData.user.id)
            console.error('Error creating admin:', dbError)
            return NextResponse.json(
                { success: false, error: `Failed to create admin: ${dbError.message}` },
                { status: 500 }
            )
        }

        return NextResponse.json({
            success: true,
            message: `Admin account created successfully! Email: ${email}, Password: ${password}`,
            admin: {
                id: admin.id,
                email: admin.email,
                full_name: admin.full_name,
            },
        })
    } catch (error: any) {
        console.error('Error in POST /api/admin/create-admin:', error)
        
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.issues[0].message },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
