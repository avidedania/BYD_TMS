import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const startTimerSchema = z.object({
    employee_id: z.string().uuid('Invalid employee ID'),
    job_process_id: z.string().uuid('Invalid process ID'),
    // removed task_id, subtask_id
});

// POST /api/time-entries/start
export async function POST(request: Request) {
    try {
        const body = await request.json();
        // Client might send job_process_id or process_id, standardizing on job_process_id
        if (body.process_id && !body.job_process_id) body.job_process_id = body.process_id;

        const { employee_id, job_process_id } = startTimerSchema.parse(body);

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        );

        // Step 1: Find job_process_assignment
        let { data: assignment, error: assignmentError } = await supabase
            .from('job_process_assignments')
            .select('id')
            .eq('job_process_id', job_process_id)
            .eq('contributor_id', employee_id)
            .single();

        // If no assignment exists, we should probably fail or create one?
        // In this new workflow, assignments are explicit. 
        // But for flexibility, if the user is authorized, maybe we create it?
        // Let's assume strict assignment for now to enforce workflow.
        // IF we want to allow "claiming" via timer start, we could do:
        if (!assignment) {
            // Optional: Create assignment if not exists
            const { data: newAssignment, error: createError } = await supabase
                .from('job_process_assignments')
                .insert({
                    job_process_id: job_process_id,
                    contributor_id: employee_id,
                    status: 'started', // Set status to started automatically
                    start_date: new Date().toISOString()
                })
                .select('id')
                .single();

            if (createError) {
                return NextResponse.json(
                    { success: false, error: 'You are not assigned to this process.' }, // Generic error if create fails (e.g. constraints)
                    { status: 400 }
                );
            }
            assignment = newAssignment;
        }

        // Step 2: Check if there's already an active timer
        const { data: activeTimer } = await supabase
            .from('time_entries')
            .select('id')
            .eq('employee_id', employee_id)
            .is('end_time', null)
            .single();

        if (activeTimer) {
            return NextResponse.json(
                { success: false, error: 'You already have an active timer running. Please stop it first.' },
                { status: 400 }
            );
        }

        // Step 3: Create time entry
        const { data: timeEntry, error: timeEntryError } = await supabase
            .from('time_entries')
            .insert({
                job_process_assignment_id: assignment.id,
                employee_id: employee_id,
                start_time: new Date().toISOString(),
                is_billable: true,
            })
            .select()
            .single();

        if (timeEntryError) throw timeEntryError;

        return NextResponse.json({
            success: true,
            data: timeEntry,
        });

    } catch (error: any) {
        console.error('Error starting timer:', error);

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.issues[0].message },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { success: false, error: error.message || 'Failed to start timer' },
            { status: 500 }
        );
    }
}
