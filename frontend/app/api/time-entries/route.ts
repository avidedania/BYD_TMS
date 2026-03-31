import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { resolveUserType } from '@/lib/user-type'
import { recordApiMetric } from '@/lib/metrics'

const createTimeEntrySchema = z.object({
    job_process_assignment_id: z.string().uuid('Invalid assignment ID').optional().nullable(),

    employee_id: z.string().uuid('Invalid employee ID'),
    start_time: z.string(),
    end_time: z.string().optional().nullable(),
    notes: z.string().optional(),
    is_billable: z.boolean().default(true),
})

// GET /api/time-entries
export async function GET(request: Request) {
    const startedAt = Date.now()
    try {
        const { searchParams } = new URL(request.url)
        const employee_id = searchParams.get('employee_id') || ''
        const job_process_id = searchParams.get('job_process_id') || ''
        const date_from = searchParams.get('date_from') || ''
        const date_to = searchParams.get('date_to') || ''
        const active_only = searchParams.get('active_only') === 'true'
        const job_number = (searchParams.get('job_number') || '').trim()
        const job_id = searchParams.get('job_id') || ''
        const client_id = searchParams.get('client_id') || ''
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)))

        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }

        const supabase = createServiceRoleClient()
        const role = await resolveUserType(user.id, supabase)
        if (!role) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }
        // Contributors/clients can only read their own time entries
        const effectiveEmployeeId = role === 'admin' ? employee_id : user.id

        // Build efficient query with database-level filtering
        // First, if filtering by job_id, client_id, or job_number, we need to find matching assignments
        let assignmentIds: string[] | null = null;
        
        if (job_id || client_id || job_number || job_process_id) {
            let jobProcessQuery = supabase
                .from('job_processes')
                .select('id, job_id, job:jobs(id, job_number, client_id)')
                .order('created_at', { ascending: false })

            if (job_process_id) {
                jobProcessQuery = jobProcessQuery.eq('id', job_process_id)
            }
            if (job_id) {
                jobProcessQuery = jobProcessQuery.eq('job_id', job_id)
            }

            const { data: jobProcesses, error: jpError } = await jobProcessQuery
            if (jpError) throw jpError

            const filteredJobProcessIds = (jobProcesses || [])
                .filter((jp: any) => {
                    const job = (jp as any).job
                    if (!job) return false
                    if (client_id && job.client_id !== client_id) return false
                    if (job_number && job.job_number && !job.job_number.toLowerCase().includes(job_number.toLowerCase())) return false
                    return true
                })
                .map((jp: any) => jp.id)

            if (filteredJobProcessIds.length === 0) {
                assignmentIds = []
            } else {
                const { data: assignments, error: assignmentError } = await supabase
                    .from('job_process_assignments')
                    .select('id')
                    .in('job_process_id', filteredJobProcessIds)
                if (assignmentError) throw assignmentError
                assignmentIds = (assignments || []).map((a: any) => a.id)
            }
        }
        
        // Build time entries query with database-level filtering
        let query = supabase
            .from('time_entries')
            .select(`
        *,
        employee:employees(id, full_name, hourly_rate),
        job_process_assignment:job_process_assignments(
          id,
          status,
          job_process:job_processes(
            id,
            is_revision,
            revision_number,
            process:processes(name),
            job:jobs(id, job_name, job_number, client:clients(company_name))
          )
        )
      `, { count: 'exact' })
            .order('start_time', { ascending: false })

        if (effectiveEmployeeId) {
            query = query.eq('employee_id', effectiveEmployeeId)
        }

        if (active_only) {
            query = query.is('end_time', null)
        }

        if (date_from) {
            query = query.gte('start_time', date_from)
        }

        if (date_to) {
            query = query.lte('start_time', date_to)
        }
        
        // Filter by assignment IDs if we have them (from job_id/client_id/job_number/job_process_id filters)
        if (assignmentIds !== null) {
            if (assignmentIds.length === 0) {
                // No matching assignments, return empty result
                const responseBody = {
                    success: true,
                    data: [],
                    total: 0,
                    page,
                    limit,
                    totalPages: 0,
                };
                await recordApiMetric({
                    endpoint: '/api/time-entries',
                    method: 'GET',
                    status_code: 200,
                    duration_ms: Date.now() - startedAt,
                    row_count: 0,
                    payload_bytes: JSON.stringify(responseBody).length,
                })
                return NextResponse.json(responseBody);
            }
            query = query.in('job_process_assignment_id', assignmentIds);
        }

        // Apply pagination at database level
        const offset = (page - 1) * limit;
        query = query.range(offset, offset + limit - 1);

        const { data: timeEntries, error, count } = await query

        if (error) throw error

        const total = count || 0;
        const paginatedData = timeEntries || [];

        const responseBody = {
            success: true,
            data: paginatedData,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
        }
        await recordApiMetric({
            endpoint: '/api/time-entries',
            method: 'GET',
            status_code: 200,
            duration_ms: Date.now() - startedAt,
            row_count: paginatedData.length,
            payload_bytes: JSON.stringify(responseBody).length,
        })
        return NextResponse.json(responseBody)
    } catch (error: any) {
        console.error('Error fetching time entries:', error)
        await recordApiMetric({
            endpoint: '/api/time-entries',
            method: 'GET',
            status_code: 500,
            duration_ms: Date.now() - startedAt,
            error: error?.message,
        })
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/time-entries
export async function POST(request: Request) {
    try {
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }

        const body = await request.json();

        // Handle manual entry which might send job_process_id instead of assignment_id
        if (body.is_manual_entry && body.job_process_id) {
            const supabase = createServiceRoleClient();

            // Find or create assignment
            // We need to find the assignment for this user (contributor) and this process
            let { data: assignment } = await supabase
                .from('job_process_assignments')
                .select('id')
                .eq('job_process_id', body.job_process_id)
                .eq('contributor_id', body.employee_id)
                .single();

            if (!assignment) {
                // If checking direct assignment fails, maybe try to create one or fail?
                // Contributors usually have assignments created by Admin or upon claiming.
                // But for time tracking, if they are tracking time, they must be assigned.
                // If not assigned, we can't track against assignment.
                // We'll throw error if no assignment found.
                return NextResponse.json(
                    { success: false, error: "No assignment found for this process. You must be assigned to track time." },
                    { status: 400 }
                )
            }

            body.job_process_assignment_id = assignment.id;
            delete body.job_process_id;
            delete body.is_manual_entry;
        }

        const validatedData = createTimeEntrySchema.parse(body)

        const supabase = createServiceRoleClient()
        const role = await resolveUserType(user.id, supabase)
        if (!role) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }
        if (role !== 'admin' && validatedData.employee_id !== user.id) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
        }

        const { data: timeEntry, error } = await supabase
            .from('time_entries')
            .insert(validatedData)
            .select(`
                *,
                employee:employees(id, full_name),
                job_process_assignment:job_process_assignments(
                  id,
                  status,
                  job_process:job_processes(
                    id,
                    process:processes(name),
                    job:jobs(id, job_name, client:clients(company_name))
                  )
                )
            `)
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: timeEntry,
        })
    } catch (error: any) {
        console.error('Error creating time entry:', error)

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
