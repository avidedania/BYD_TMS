
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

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
    try {
        const { searchParams } = new URL(request.url)
        const employee_id = searchParams.get('employee_id') || ''
        const job_process_id = searchParams.get('job_process_id') || ''
        const date_from = searchParams.get('date_from') || ''
        const date_to = searchParams.get('date_to') || ''
        const active_only = searchParams.get('active_only') === 'true'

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
            job:jobs(id, job_name, client:clients(company_name))
          )
        )
      `)
            .order('start_time', { ascending: false })

        if (employee_id) {
            query = query.eq('employee_id', employee_id)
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

        const { data: timeEntries, error } = await query

        if (error) throw error

        let filteredEntries = timeEntries || [];

        // Filter by job_process_id if needed (via nested relation)
        if (job_process_id) {
            filteredEntries = filteredEntries.filter((entry: any) =>
                entry.job_process_assignment?.job_process?.id === job_process_id
            );
        }

        return NextResponse.json({
            success: true,
            data: filteredEntries,
            total: filteredEntries.length
        })
    } catch (error: any) {
        console.error('Error fetching time entries:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/time-entries
export async function POST(request: Request) {
    try {
        const body = await request.json();

        // Handle manual entry which might send job_process_id instead of assignment_id
        if (body.is_manual_entry && body.job_process_id) {
            const supabase = createClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!
            );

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

// PUT /api/time-entries/[id]
export async function PUT(request: Request, { params }: { params: { id: string } }) {
    // Basic implementation for stopping timer (updating end_time)
    try {
        const { id } = params;
        const body = await request.json();

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
        );

        const { data, error } = await supabase
            .from('time_entries')
            .update(body)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
