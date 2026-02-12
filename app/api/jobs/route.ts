import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const createJobSchema = z.object({
    job_name: z.string().min(1, 'Job name is required'),
    description: z.string().optional(),
    client_id: z.string().uuid('Invalid client ID'),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    status: z.enum(['active', 'on_hold', 'completed', 'cancelled']).default('active'),
    brand: z.string().max(100).optional(),
    medium: z.string().max(50).optional(),
    size: z.string().max(50).optional(),
    quantity: z.number().int().positive().optional(),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    process_ids: z.array(z.string().uuid()).optional(), // Selected processes for this job
})

// GET /api/jobs
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search') || ''
        const client_id = searchParams.get('client_id') || ''
        const status = searchParams.get('status') || ''
        const priority = searchParams.get('priority') || ''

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

        // Pagination support
        const page = parseInt(searchParams.get('page') || '1')
        const limit = parseInt(searchParams.get('limit') || '20')
        const offset = (page - 1) * limit

        let query = supabase
            .from('jobs')
            .select(`
        *,
        client:clients(id, full_name, company_name)
      `, { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (search) {
            query = query.or(`job_name.ilike.%${search}%,job_number.ilike.%${search}%`)
        }

        if (client_id) {
            query = query.eq('client_id', client_id)
        }

        if (status) {
            query = query.eq('status', status)
        }

        if (priority) {
            query = query.eq('priority', priority)
        }

        const { data: jobs, error, count } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: jobs || [],
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit)
        })
    } catch (error: any) {
        console.error('Error fetching jobs:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/jobs
export async function POST(request: Request) {
    try {
        const body = await request.json()
        const validatedData = createJobSchema.parse(body)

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

        const { process_ids, ...jobData } = validatedData

        // Generate job number before inserting
        let jobNumber: string
        const { data: jobNumberResult, error: jobNumberError } = await supabase
            .rpc('generate_job_number')

        if (jobNumberError) {
            // Fallback: generate manually if RPC fails
            console.warn('RPC generate_job_number failed, using fallback:', jobNumberError)
            const currentYear = new Date().getFullYear()
            const { data: existingJobs } = await supabase
                .from('jobs')
                .select('job_number')
                .like('job_number', `JOB-${currentYear}-%`)
                .order('job_number', { ascending: false })
                .limit(1)

            let nextSeq = 1
            if (existingJobs && existingJobs.length > 0 && existingJobs[0].job_number) {
                const lastNumber = existingJobs[0].job_number.match(/-(\d+)$/)
                if (lastNumber) {
                    nextSeq = parseInt(lastNumber[1]) + 1
                }
            }
            jobNumber = `JOB-${currentYear}-${nextSeq.toString().padStart(3, '0')}`
        } else {
            jobNumber = jobNumberResult
        }

        // Insert job with generated job number
        const { data: job, error } = await supabase
            .from('jobs')
            .insert({
                ...jobData,
                job_number: jobNumber
            })
            .select(`
        *,
        client:clients(id, full_name, company_name)
      `)
            .single()

        if (error) throw error

        // Create job_processes entries for selected processes
        if (validatedData.process_ids && validatedData.process_ids.length > 0) {
            const jobProcesses = validatedData.process_ids.map((processId: string) => ({
                job_id: job.id,
                process_lookup_id: processId,
                status: 'pending'
            }))

            const { error: processError } = await supabase
                .from('job_processes')
                .insert(jobProcesses)

            if (processError) throw processError
        }

        return NextResponse.json({
            success: true,
            data: job,
        }, { status: 201 })
    } catch (error: any) {
        console.error('Error creating job:', error)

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
