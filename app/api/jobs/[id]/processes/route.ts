import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// GET /api/jobs/[id]/processes - Get all processes for a job
export async function GET(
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

        const { data: jobProcesses, error } = await supabase
            .from('job_processes')
            .select(`
                id,
                status,
                created_at,
                process_lookup_id,
                processes:process_lookup_id (
                    id,
                    name,
                    description,
                    sequence_number
                )
            `)
            .eq('job_id', id)
            .order('processes(sequence_number)', { ascending: true })

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: jobProcesses,
        })
    } catch (error: any) {
        console.error('Error fetching job processes:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
