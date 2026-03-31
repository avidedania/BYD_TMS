// TEMPORARY: Admin password reset endpoint
// Use this once to reset admin password, then delete this file for security
// Call: POST /api/admin/reset-password with { "email": "admin@example.com", "new_password": "YourNewPassword123!" }

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { isProdEnv, requireAdminUser } from '@/lib/auth/require-admin'

const resetSchema = z.object({
    email: z.string().email('Invalid email address'),
    new_password: z.string().min(8, 'Password must be at least 8 characters'),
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
        const { email, new_password } = resetSchema.parse(body)

        const supabase = createServiceRoleClient()

        // Find user by email in any table (admin, employee, or client)
        const [adminRes, empRes, clientRes] = await Promise.all([
            supabase.from('admins').select('id, email').eq('email', email.toLowerCase()).single(),
            supabase.from('employees').select('id, email').eq('email', email.toLowerCase()).single(),
            supabase.from('clients').select('id, email').eq('email', email.toLowerCase()).single(),
        ])

        const user = adminRes.data ?? empRes.data ?? clientRes.data
        const userType = adminRes.data ? 'admin' : empRes.data ? 'contributor' : clientRes.data ? 'client' : null

        if (!user || !userType) {
            return NextResponse.json(
                { success: false, error: 'User not found with this email' },
                { status: 404 }
            )
        }

        // Update password in Supabase Auth
        const { error: updateError } = await supabase.auth.admin.updateUserById(
            user.id,
            { password: new_password }
        )

        if (updateError) {
            console.error('Error updating password:', updateError)
            return NextResponse.json(
                { success: false, error: updateError.message },
                { status: 500 }
            )
        }

        return NextResponse.json({
            success: true,
            message: `Password reset successfully for ${email} (${userType}). You can now log in with the new password.`,
            user_type: userType,
        })
    } catch (error: any) {
        console.error('Error in POST /api/admin/reset-password:', error)
        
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
