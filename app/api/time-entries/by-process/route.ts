import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// GET /api/time-entries/by-process
// Returns time entries grouped by process for client view
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const client_id = searchParams.get('client_id') || ''
        const job_id = searchParams.get('job_id') || ''

        if (!client_id) {
            return NextResponse.json(
                { success: false, error: 'Client ID is required' },
                { status: 400 }
            )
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

        // Get time entries for client's jobs, grouped by process
        // Query path: time_entries -> job_process_assignment -> job_process -> job -> client
        let query = supabase
            .from('time_entries')
            .select(`
                id,
                duration_minutes,
                start_time,
                end_time,
                job_process_assignment:job_process_assignments!inner(
                  job_process:job_processes!inner(
                    id,
                    process:processes(name),
                    job:jobs!inner(
                      id,
                      job_name,
                      client_id
                    )
                  )
                ),
                employee:employees(full_name)
            `)
            .eq('job_process_assignment.job_process.job.client_id', client_id)
            .not('end_time', 'is', null) // Only completed entries

        if (job_id && job_id !== 'all') {
            query = query.eq('job_process_assignment.job_process.job.id', job_id)
        }

        const { data: timeEntries, error } = await query

        if (error) throw error

        // Group by process
        const processGroups: Record<string, any> = {}

        timeEntries?.forEach((entry: any) => {
            const assignment = entry.job_process_assignment;
            const jobProcess = assignment?.job_process;
            const process = jobProcess?.process;
            const job = jobProcess?.job;

            const processId = jobProcess?.id || 'unspecified'
            const processName = process ? process.name : 'General / Unspecified'

            if (!processGroups[processId]) {
                processGroups[processId] = {
                    process_id: processId,
                    process_name: processName,
                    total_minutes: 0,
                    entry_count: 0,
                    jobs: new Set(),
                }
            }

            processGroups[processId].total_minutes += entry.duration_minutes || 0
            processGroups[processId].entry_count += 1
            if (job) {
                processGroups[processId].jobs.add(job.job_name)
            }
        })

        // Convert to array and format
        const result = Object.values(processGroups).map((group: any) => ({
            ...group,
            jobs: Array.from(group.jobs),
            total_hours: (group.total_minutes / 60).toFixed(2),
        }))

        // Sort by total minutes desc
        result.sort((a, b) => b.total_minutes - a.total_minutes)

        return NextResponse.json({
            success: true,
            data: result,
            total_entries: timeEntries?.length || 0,
        })
    } catch (error: any) {
        console.error('Error fetching time by process:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
