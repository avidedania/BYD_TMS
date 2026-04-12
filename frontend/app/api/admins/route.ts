import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { requireAdminUser } from '@/lib/auth/require-admin'

// Validation schema
const createAdminSchema = z.object({
    email: z.string().email('Invalid email address'),
    full_name: z.string().min(2, 'Name must be at least 2 characters'),
    password: z.string().min(8, 'Password must be at least 8 characters').optional(),
})

// Password generation utility
function generatePassword(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%'
    let password = ''
    for (let i = 0; i < 12; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return password
}

// GET /api/admins - List all admins
export async function GET(request: Request) {
    try {
        const adminCheck = await requireAdminUser()
        if (!adminCheck.ok) {
            return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status })
        }

        const { searchParams } = new URL(request.url)
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)))
        const offset = (page - 1) * limit

        const supabase = createServiceRoleClient()

        const { data: admins, error, count } = await supabase
            .from('admins')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: admins,
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit) || 1,
        })
    } catch (error: any) {
        console.error('Error fetching admins:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/admins - Create new admin
export async function POST(request: Request) {
    try {
        const adminCheck = await requireAdminUser()
        if (!adminCheck.ok) {
            return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status })
        }

        const body = await request.json()

        // Validate input
        const validatedData = createAdminSchema.parse(body)

        // Generate password if not provided
        const password = validatedData.password || generatePassword()

        // Use service role to bypass RLS
        const supabase = createServiceRoleClient()

        // 1. Create user in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: validatedData.email,
            password: password,
            email_confirm: true,
        })

        if (authError) throw authError
        if (!authData.user) throw new Error('Failed to create auth user')

        // 2. Insert into admins table
        const { data: admin, error: dbError } = await supabase
            .from('admins')
            .insert({
                id: authData.user.id,
                email: validatedData.email,
                full_name: validatedData.full_name,
                is_active: true,
            })
            .select()
            .single()

        if (dbError) {
            // Rollback: delete auth user if database insert fails
            await supabase.auth.admin.deleteUser(authData.user.id)
            throw dbError
        }

        return NextResponse.json({
            success: true,
            data: admin,
            password: password, // Return password to show to admin
        })
    } catch (error: any) {
        console.error('Error creating admin:', error)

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
