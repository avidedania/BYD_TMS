import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateJobSchema = z.object({
    job_name: z.string().min(1).optional(),
    description: z.string().optional(),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    status: z.enum(['active', 'on_hold', 'completed', 'cancelled']).optional(),
    brand: z.string().max(100).optional(),
    medium: z.string().max(50).optional(),
    size: z.string().max(50).optional(),
    quantity: z.number().int().positive().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
})

// GET /api/jobs/[id]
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

        const { data: job, error } = await supabase
            .from('jobs')
            .select(`
        *,
        client:clients(id, full_name, company_name, email),
        tasks(
            id, 
            task_name, 
            status, 
            process_id, 
            priority, 
            due_date,
            task_assignments(employee:employees(full_name))
        ),
        job_processes(
            id,
            status,
            process_lookup:processes(id, name, description, sequence_number)
        )
      `)
            .eq('id', id)
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: job,
        })
    } catch (error: any) {
        console.error('Error fetching job:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// PUT /api/jobs/[id]
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params
        const validatedData = updateJobSchema.parse(body)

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

        const { data: job, error } = await supabase
            .from('jobs')
            .update(validatedData)
            .eq('id', id)
            .select(`
        *,
        client:clients(id, full_name, company_name)
      `)
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: job,
        })
    } catch (error: any) {
        console.error('Error updating job:', error)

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

// DELETE /api/jobs/[id]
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
            .from('jobs')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Job deleted successfully',
        })
    } catch (error: any) {
        console.error('Error deleting job:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
