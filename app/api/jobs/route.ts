import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const createJobSchema = z.object({
    job_name: z.string().min(1, 'Job name is required'),
    description: z.string().optional(),
    client_id: z.string().uuid('Invalid client ID'),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    status: z.enum(['active', 'on_hold', 'completed', 'cancelled']).default('active'),
    brand: z.string().max(100).optional().nullable(),
    medium: z.string().max(50).optional().nullable(),
    size: z.string().max(50).optional().nullable(),
    quantity: z.union([z.number().int().positive(), z.literal(""), z.null()]).optional().transform(val => val === "" || val === null ? undefined : val),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    process_ids: z.array(z.string().uuid()).optional(),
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

// Helper function to insert job processes with column name detection
async function insertJobProcesses(supabase: any, jobId: string, processIds: string[]) {
    // Try with process_lookup_id first (used in migrations)
    const jobProcessesLookup = processIds.map((processId: string) => ({
        job_id: jobId,
        process_lookup_id: processId,
        status: 'pending'
    }))

    console.log('Attempting insert with process_lookup_id...')
    let { data, error } = await supabase
        .from('job_processes')
        .insert(jobProcessesLookup)
        .select()

    if (error) {
        console.log('process_lookup_id failed:', error.message)
        
        // If that fails, try with process_id (used in schema.sql)
        if (error.message.includes('process_lookup_id') || error.code === '42703') {
            console.log('Attempting insert with process_id...')
            const jobProcessesId = processIds.map((processId: string) => ({
                job_id: jobId,
                process_id: processId,
                status: 'pending'
            }))

            const result = await supabase
                .from('job_processes')
                .insert(jobProcessesId)
                .select()
            
            data = result.data
            error = result.error
        }
    }

    return { data, error }
}

// POST /api/jobs
export async function POST(request: Request) {
    try {
        const body = await request.json()
        console.log('=== POST /api/jobs ===')
        console.log('Received body:', JSON.stringify(body, null, 2))
        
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
        
        console.log('Process IDs to link:', process_ids)

        // Generate job number
        const currentYear = new Date().getFullYear()
        
        const { data: existingJobs, error: countError } = await supabase
            .from('jobs')
            .select('job_number')
            .like('job_number', `JOB-${currentYear}-%`)
        
        let nextSeq = 1
        if (!countError && existingJobs && existingJobs.length > 0) {
            const sequences = existingJobs
                .map(j => {
                    const match = j.job_number?.match(/-(\d+)$/)
                    return match ? parseInt(match[1]) : 0
                })
                .filter(n => !isNaN(n))
            
            if (sequences.length > 0) {
                nextSeq = Math.max(...sequences) + 1
            }
        }
        
        const jobNumber = `JOB-${currentYear}-${nextSeq.toString().padStart(3, '0')}`

        // Insert job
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

        if (error) {
            console.error('Error creating job:', error)
            throw error
        }

        console.log('Job created successfully:', job.id)

        // Create job_processes entries for selected processes
        if (process_ids && process_ids.length > 0) {
            console.log('Linking', process_ids.length, 'processes to job', job.id)
            
            const { data: insertedProcesses, error: processError } = await insertJobProcesses(
                supabase, 
                job.id, 
                process_ids
            )

            if (processError) {
                console.error('Error linking processes:', processError)
                // Return the error in response so we can see it
                return NextResponse.json({
                    success: true,
                    data: job,
                    warning: `Job created but processes could not be linked: ${processError.message}`
                }, { status: 201 })
            } else {
                console.log('Successfully linked processes:', insertedProcesses?.length || 0)
            }
        }

        return NextResponse.json({
            success: true,
            data: job,
        }, { status: 201 })
    } catch (error: any) {
        console.error('Error in POST /api/jobs:', error)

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
