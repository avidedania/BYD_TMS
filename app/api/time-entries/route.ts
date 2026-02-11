import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const createTimeEntrySchema = z.object({
    task_assignment_id: z.string().uuid('Invalid task assignment ID'),
    employee_id: z.string().uuid('Invalid employee ID'),
    start_time: z.string(),
    end_time: z.string().optional().nullable(),
    notes: z.string().optional(),
    process_id: z.string().uuid().optional().nullable(),
    subtask_id: z.string().uuid().optional().nullable(), // Support subtask-level time tracking
    is_billable: z.boolean().default(true),
})

// GET /api/time-entries
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const employee_id = searchParams.get('employee_id') || ''
        const task_id = searchParams.get('task_id') || ''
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
        employee:employees(id, full_name),
        process:processes(id, name),
        subtask:subtasks(id, title, is_completed),
        task_assignment:task_assignments(
          id,
          task_id,
          task:tasks(id, task_name, job:jobs(id, job_name, client:clients(id, company_name)))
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

        // Filter by task_id - easier to do this in JS if relation filtering is tricky, 
        // but let's try to filter via the relation first or just filter in memory for now 
        // as Supabase filtering on deep relations can be complex. 
        // However, we can use the inner join approach if we want.
        // For simplicity and to avoid complex RLS/Join issues, we'll fetch then filter if task_id is present
        // OR better: we first find assignment IDs for this task.

        const { data: timeEntries, error } = await query

        if (error) throw error

        let filteredEntries = timeEntries;
        if (task_id && timeEntries) {
            filteredEntries = timeEntries.filter((entry: any) =>
                entry.task_assignment?.task?.id === task_id
            );
        }

        return NextResponse.json({
            success: true,
            data: filteredEntries,
            total: filteredEntries?.length || 0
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

        // Handle manual entry which might send task_id instead of task_assignment_id
        if (body.is_manual_entry && body.task_id) {
            const supabase = createClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!
            );

            // Find or create assignment
            let { data: assignment } = await supabase
                .from('task_assignments')
                .select('id')
                .eq('task_id', body.task_id)
                .eq('assigned_to', body.employee_id) // Using proper column name now
                .single();

            if (!assignment) {
                const { data: newAssignment, error: createError } = await supabase
                    .from('task_assignments')
                    .insert({
                        task_id: body.task_id,
                        assigned_to: body.employee_id,
                        assigned_at: new Date().toISOString(),
                    })
                    .select('id')
                    .single();

                if (createError) throw createError;
                assignment = newAssignment;
            }

            body.task_assignment_id = assignment.id;
            delete body.task_id;
            delete body.is_manual_entry; // Cleanup before validation/insert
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
                process:processes(id, name),
                task_assignment:task_assignments(
                    id,
                    task_id,
                    task:tasks(id, task_name, job:jobs(id, job_name, client:clients(company_name)))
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
