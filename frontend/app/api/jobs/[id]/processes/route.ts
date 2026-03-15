import { NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/service'

// GET /api/jobs/[id]/processes - Get all processes for a job
export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const supabase = createServiceRoleClient()

        const { data: jobProcesses, error } = await supabase
            .from('job_processes')
            .select(`
                id,
                status,
                created_at,
                sequence_number,
                process_lookup_id,
                processes:process_lookup_id (
                    id,
                    name,
                    description,
                    sequence_number
                )
            `)
            .eq('job_id', id)
            .order('sequence_number', { ascending: true })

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
