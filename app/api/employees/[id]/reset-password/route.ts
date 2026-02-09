import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

function generatePassword(): string {
    const length = 12
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
    let password = ''
    for (let i = 0; i < length; i++) {
        password += charset.charAt(Math.floor(Math.random() * charset.length))
    }
    return password
}

// POST /api/employees/[id]/reset-password
export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        )

        // Generate new password
        const newPassword = generatePassword()

        // Update user password in Supabase Auth
        const { data: user, error } = await supabase.auth.admin.updateUserById(
            id,
            { password: newPassword }
        )

        if (error) throw error

        return NextResponse.json({
            success: true,
            password: newPassword,
            message: 'Password reset successfully',
        })
    } catch (error: any) {
        console.error('Error resetting password:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
