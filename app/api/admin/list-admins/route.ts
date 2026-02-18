// TEMPORARY: List all admins endpoint
// Use this to see what admin accounts exist
// Call: GET /api/admin/list-admins

import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET() {
    try {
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

        const { data: admins, error } = await supabase
            .from('admins')
            .select('id, email, full_name, created_at')
            .order('created_at', { ascending: false })

        if (error) throw error

        return NextResponse.json({
            success: true,
            admins: admins || [],
            count: admins?.length || 0,
        })
    } catch (error: any) {
        console.error('Error listing admins:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
