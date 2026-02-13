import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Test endpoint to insert a job_process directly
export async function POST(request: Request) {
    try {
        const body = await request.json()
        const { job_id, process_lookup_id } = body

        if (!job_id || !process_lookup_id) {
            return NextResponse.json({
                success: false,
                error: 'job_id and process_lookup_id are required'
            }, { status: 400 })
        }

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

        console.log('Testing insert with:', { job_id, process_lookup_id })

        const { data, error } = await supabase
            .from('job_processes')
            .insert({
                job_id,
                process_lookup_id,
                status: 'pending'
            })
            .select()
            .single()

        if (error) {
            console.error('Insert error:', error)
            return NextResponse.json({
                success: false,
                error: error.message,
                details: error
            }, { status: 500 })
        }

        console.log('Insert successful:', data)

        return NextResponse.json({
            success: true,
            data
        })
    } catch (error: any) {
        console.error('Test insert error:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
