import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { ActivityLogger, getCurrentUserInfo } from '@/lib/activity-logger'
import { createNotifications } from '@/lib/notifications'

const createTaskSchema = z.object({
    job_id: z.string().uuid('Invalid job ID'),
    process_id: z.string().uuid('Invalid process ID'), // Now required - tasks belong to a job_process
    task_name: z.string().min(1, 'Task name is required'),
    description: z.string().optional(),
    status: z.enum(['pending', 'in_progress', 'completed', 'blocked']).default('pending'),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    start_date: z.string().optional(),
    due_date: z.string().optional(),
    estimated_hours: z.string().optional(),
    assigned_employees: z.array(z.string().uuid()).optional(),
})

// GET /api/tasks
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search') || ''
        const job_id = searchParams.get('job_id') || ''
        const status = searchParams.get('status') || ''
        const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : null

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
            .from('tasks')
            .select(`
        id,
        job_id,
        task_name,
        description,
        status,
        priority,
        start_date,
        due_date,
        estimated_hours,
        created_at,
        updated_at,
        process_id,
        job_process:job_processes(
            id,
            process:processes(id, name, sequence_number)
        ),
        job:jobs(id, job_name, client:clients(company_name)),
        task_assignments(
          id,
          assigned_to,
          employee:employees(id, full_name)
        )
      `)
            .order('created_at', { ascending: false })

        if (search) {
            query = query.ilike('task_name', `%${search}%`)
        }

        if (job_id) {
            query = query.eq('job_id', job_id)
        }

        if (status) {
            query = query.eq('status', status)
        }

        if (limit && limit > 0) {
            query = query.limit(limit)
        }

        const { data: tasks, error } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: tasks,
            total: tasks?.length || 0
        })
    } catch (error: any) {
        console.error('Error fetching tasks:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/tasks
export async function POST(request: Request) {
    try {
        const body = await request.json()
        const { assigned_employees, ...taskData } = body
        const validatedData = createTaskSchema.parse(body)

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

        // Create task with process_id
        const { data: task, error: taskError } = await supabase
            .from('tasks')
            .insert({
                job_id: validatedData.job_id,
                process_id: validatedData.process_id, // Link task to job_process
                task_name: validatedData.task_name,
                description: validatedData.description,
                status: validatedData.status,
                priority: validatedData.priority,
                start_date: validatedData.start_date,
                due_date: validatedData.due_date,
                estimated_hours: validatedData.estimated_hours,
            })
            .select()
            .single()

        if (taskError) throw taskError

        // Create task assignments if employees are assigned
        if (assigned_employees && assigned_employees.length > 0) {
            const assignments = assigned_employees.map((employeeId: string) => ({
                task_id: task.id,
                assigned_to: employeeId,
                status: validatedData.status,
            }))

            const { error: assignmentError } = await supabase
                .from('task_assignments')
                .insert(assignments)

            if (assignmentError) throw assignmentError
        }

        // Log activity
        const userInfo = await getCurrentUserInfo();
        if (userInfo) {
            await ActivityLogger.taskCreated(
                task.id,
                task.task_name,
                userInfo.id,
                userInfo.type
            );
        }

        // Notify assigned employees
        if (assigned_employees && assigned_employees.length > 0) {
            // Filter out self-assignment (if needed, though tasks are usually assigned by others)
            const recipients = assigned_employees.filter((id: string) => id !== userInfo?.id);

            if (recipients.length > 0) {
                await createNotifications(recipients.map((userId: string) => ({
                    userId,
                    type: 'task_assigned',
                    title: 'New Task Assigned',
                    message: `You have been assigned to task: ${validatedData.task_name}`,
                    link: `/employee_dashboard/tasks?highlight=${task.id}`
                })));
            }
        }

        return NextResponse.json({
            success: true,
            data: task,
        })
    } catch (error: any) {
        console.error('Error creating task:', error)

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
