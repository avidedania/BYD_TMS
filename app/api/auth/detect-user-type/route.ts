import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
    try {
        const { userId } = await request.json()

        if (!userId) {
            return NextResponse.json({ error: 'User ID required' }, { status: 400 })
        }

        // Use service role to bypass RLS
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

        // Check admins table
        const { data: admin } = await supabase
            .from('admins')
            .select('id')
            .eq('id', userId)
            .single()

        if (admin) {
            return NextResponse.json({ userType: 'admin' })
        }

        // Check employees table
        const { data: employee } = await supabase
            .from('employees')
            .select('id')
            .eq('id', userId)
            .single()

        if (employee) {
            return NextResponse.json({ userType: 'employee' })
        }

        // Check clients table
        const { data: client } = await supabase
            .from('clients')
            .select('id')
            .eq('id', userId)
            .single()

        if (client) {
            return NextResponse.json({ userType: 'client' })
        }

        return NextResponse.json({ userType: null })
    } catch (error) {
        console.error('Error detecting user type:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
