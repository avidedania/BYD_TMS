import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const startTimerSchema = z.object({
    task_id: z.string().uuid('Invalid task ID'),
    employee_id: z.string().uuid('Invalid employee ID'),
    process_id: z.string().uuid().optional().nullable(),
    subtask_id: z.string().uuid().optional().nullable(),
});

// POST /api/time-entries/start
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { task_id, employee_id, process_id, subtask_id } = startTimerSchema.parse(body);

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

        // Step 1: Find or create task assignment
        let { data: assignment, error: assignmentError } = await supabase
            .from('task_assignments')
            .select('id')
            .eq('task_id', task_id)
            .eq('assigned_to', employee_id)
            .single();

        // If no assignment exists, create one
        if (assignmentError || !assignment) {
            const { data: newAssignment, error: createError } = await supabase
                .from('task_assignments')
                .insert({
                    task_id,
                    assigned_to: employee_id,
                    assigned_at: new Date().toISOString(),
                })
                .select('id')
                .single();

            if (createError) {
                throw new Error(`Failed to create task assignment: ${createError.message}`);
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
                task_assignment_id: assignment.id,
                employee_id: employee_id,
                start_time: new Date().toISOString(),
                is_billable: true,
                process_id: process_id || null,
                subtask_id: subtask_id || null,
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
