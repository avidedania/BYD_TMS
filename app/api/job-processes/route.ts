import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const client_id = searchParams.get('client_id')
        const employee_id = searchParams.get('employee_id')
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

        let query = supabase
            .from('job_processes')
            .select(`
                *,
                job:jobs!inner (
                    id,
                    job_name,
                    client_id,
                    client:clients (
                        company_name
                    )
                ),
                process_lookup:processes (
                    name,
                    sequence_number
                ),
                tasks (
                    id,
                    status,
                    task_assignments (
                        employee_id
                    )
                )
            `)
            .order('created_at', { ascending: false })

        if (client_id) {
            query = query.eq('job.client_id', client_id)
        }

        if (job_id) {
            query = query.eq('job_id', job_id)
        }

        // For employees, we only want processes that have tasks assigned to them
        // However, Supabase complex filtering on nested arrays in .select() is tricky for filtering the *parent* rows.
        // Doing !inner on tasks and task_assignments enforces that relation exists.

        if (employee_id) {
            // We need to use !inner to filter the parent rows based on the child condition
            // But existing select has tasks (left join). We need to modify it?
            // Actually, if we filter by tasks.task_assignments.employee_id, verify syntax.
            // Supabase JS doesn't support deep filtering in the main query builder easily without modifying the select string to use !inner.

            // Let's retry the select with !inner for tasks if employee_id is present
            query = supabase
                .from('job_processes')
                .select(`
                    *,
                    job:jobs!inner (
                        id,
                        job_name,
                        client_id,
                        client:clients (company_name)
                    ),
                    process_lookup:processes (
                        name,
                        sequence_number
                    ),
                    tasks!inner (
                        id,
                        status,
                        task_assignments!inner (
                            employee_id
                        )
                    )
                `)
                .eq('tasks.task_assignments.employee_id', employee_id)
                .order('created_at', { ascending: false })
        }

        const { data, error } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: data
        })

    } catch (error: any) {
        console.error('Error fetching job processes:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
