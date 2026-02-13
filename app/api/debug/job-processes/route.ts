import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Debug endpoint to check job_processes directly
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const job_id = searchParams.get('job_id')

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

        // Get all job_processes
        let query = supabase
            .from('job_processes')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50)

        if (job_id) {
            query = query.eq('job_id', job_id)
        }

        const { data, error } = await query

        if (error) throw error

        // Also get count
        const { count } = await supabase
            .from('job_processes')
            .select('*', { count: 'exact', head: true })

        return NextResponse.json({
            success: true,
            total_count: count,
            data: data,
            filtered_by_job_id: job_id || 'none'
        })
    } catch (error: any) {
        console.error('Debug error:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
