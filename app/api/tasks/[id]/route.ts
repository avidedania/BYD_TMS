import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { ActivityLogger, getCurrentUserInfo } from '@/lib/activity-logger'

const updateTaskSchema = z.object({
    task_name: z.string().min(1).optional(),
    description: z.string().optional(),
    status: z.enum(['pending', 'in_progress', 'completed', 'blocked']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    start_date: z.string().optional(),
    due_date: z.string().optional(),
    estimated_hours: z.string().optional(),
    process_id: z.string().uuid().optional().nullable(),
    process_ids: z.array(z.string().uuid()).optional(),
    subtasks: z.array(z.union([
        z.string(),
        z.object({
            title: z.string(),
            is_completed: z.boolean().optional()
        })
    ])).optional(),
})

// GET /api/tasks/[id]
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

        const { data: task, error } = await supabase
            .from('tasks')
            .select(`
        id,
        job_id,
        process_id,
        task_name,
        description,
        status,
        priority,
        start_date,
        due_date,
        estimated_hours,
        created_at,
        updated_at,
        job:jobs(id, job_name, client:clients(company_name)),
        task_assignments(id, assigned_to, employee:employees(id, full_name, email)),
        task_processes(
            id,
            process_id,
            sequence_order,
            is_completed,
            process:processes(id, name)
        ),
        subtasks(
            id,
            title,
            is_completed,
            created_at
        )
      `)
            .eq('id', id)
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: task,
        })
    } catch (error: any) {
        console.error('Error fetching task:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// PATCH /api/tasks/[id] - Alias for PUT
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    return PUT(request, { params });
}

// PUT /api/tasks/[id]
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params
        const { process_ids, subtasks, ...updateData } = body
        const validatedData = updateTaskSchema.parse(body)

        // Remove process_ids and subtasks from validatedData before update
        const { process_ids: _p, subtasks: _s, ...taskUpdateData } = validatedData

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

        const { data: task, error } = await supabase
            .from('tasks')
            .update(taskUpdateData)
            .eq('id', id)
            .select(`
        *,
        job:jobs(id, job_name)
      `)
            .single()

        if (error) throw error

        // Update processes if provided
        if (process_ids) {
            // Delete existing task processes
            const { error: deleteError } = await supabase
                .from('task_processes')
                .delete()
                .eq('task_id', id)

            if (deleteError) throw deleteError

            // Insert new task processes
            if (process_ids.length > 0) {
                // Fetch sequence numbers for the selected processes
                const { data: processData, error: fetchError } = await supabase
                    .from('processes')
                    .select('id, sequence_number')
                    .in('id', process_ids)

                if (fetchError) throw fetchError

                const processMap = new Map(processData?.map(p => [p.id, p.sequence_number]))

                const processes = process_ids.map((processId: string) => ({
                    task_id: id,
                    process_id: processId,
                    sequence_order: processMap.get(processId) || 1
                }))

                const { error: insertError } = await supabase
                    .from('task_processes')
                    .insert(processes)

                if (insertError) throw insertError
            }
        }

        // Update subtasks if provided
        if (subtasks) {
            // Delete existing subtasks for this task
            // Strategy: Full replace for simplicity as per plan
            const { error: deleteSubtasksError } = await supabase
                .from('subtasks')
                .delete()
                .eq('task_id', id)

            if (deleteSubtasksError) throw deleteSubtasksError

            // Insert new subtasks
            if (subtasks.length > 0) {
                const subtasksToInsert = subtasks.map((st: any) => ({
                    task_id: id,
                    title: typeof st === 'string' ? st : st.title,
                    is_completed: typeof st === 'string' ? false : (st.is_completed || false)
                }))

                const { error: insertSubtasksError } = await supabase
                    .from('subtasks')
                    .insert(subtasksToInsert)

                if (insertSubtasksError) throw insertSubtasksError
            }
        }

        // Log Activity
        const userInfo = await getCurrentUserInfo();
        if (userInfo) {
            await ActivityLogger.taskUpdated(
                task.id,
                task.task_name,
                userInfo.id,
                userInfo.type,
                { ...taskUpdateData, process_ids, subtasks: subtasks ? 'updated' : undefined }
            );
        }

        return NextResponse.json({
            success: true,
            data: task,
        })
    } catch (error: any) {
        console.error('Error updating task:', error)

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

// DELETE /api/tasks/[id]
export async function DELETE(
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

        const { error } = await supabase
            .from('tasks')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Task deleted successfully',
        })
    } catch (error: any) {
        console.error('Error deleting task:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
