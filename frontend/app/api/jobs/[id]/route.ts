import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { canUserAssignWork } from '@/lib/user-type'

const updateJobSchema = z.object({
    job_name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    status: z.enum(['active', 'on_hold', 'completed', 'cancelled']).optional(),
    brand: z.string().max(100).optional().nullable(),
    medium: z.string().max(50).optional().nullable(),
    size: z.string().max(50).optional().nullable(),
    quantity: z.union([z.number().int().positive(), z.null()]).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    cta: z.string().max(5000).optional().nullable(),
    mandates: z.string().max(5000).optional().nullable(),
    process_ids: z.array(z.string().uuid()).optional(),
})

// Helper to detect which column name the database uses
async function getProcessColumnName(supabase: any): Promise<'process_lookup_id' | 'process_id'> {
    // Try to query with process_lookup_id first
    const { error } = await supabase
        .from('job_processes')
        .select('process_lookup_id')
        .limit(1)
    
    if (error && (error.message.includes('process_lookup_id') || error.code === '42703')) {
        return 'process_id'
    }
    return 'process_lookup_id'
}

// GET /api/jobs/[id]
export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        console.log('=== GET /api/jobs/[id] ===')
        console.log('Job ID:', id)

        const supabase = createServiceRoleClient()

        // Get the job with client info
        const { data: job, error: jobError } = await supabase
            .from('jobs')
            .select(`
                *,
                client:clients(id, full_name, company_name, email)
            `)
            .eq('id', id)
            .single()

        if (jobError) {
            console.error('Error fetching job:', jobError)
            throw jobError
        }

        // Detect which column name the database uses
        const processColumn = await getProcessColumnName(supabase)
        console.log('Using process column:', processColumn)

        // Get job_processes - try both column names
        let jobProcesses: any[] = []
        
        // First try with the detected column
        const { data: jpData, error: jpError } = await supabase
            .from('job_processes')
            .select('*')
            .eq('job_id', id)

        if (jpError) {
            console.error('Error fetching job_processes:', jpError)
        } else {
            jobProcesses = jpData || []
        }

        console.log('Found', jobProcesses.length, 'job_processes')

        // Enrich job_processes with process details
        const enrichedJobProcesses = await Promise.all(
            jobProcesses.map(async (jp) => {
                // Get the process ID from whichever column exists
                const processId = jp.process_lookup_id || jp.process_id
                
                if (!processId) {
                    console.log('No process ID found for job_process:', jp.id)
                    return { ...jp, process: null, assignments: [] }
                }

                // Get process details
                const { data: process } = await supabase
                    .from('processes')
                    .select('id, name, description, sequence_number')
                    .eq('id', processId)
                    .single()

                // Get assignments for this job_process
                const { data: assignments } = await supabase
                    .from('job_process_assignments')
                    .select('id, employee_id, contributor_id, status, progress, description, start_date, end_date, assigned_by')
                    .eq('job_process_id', jp.id)

                // Get contributor details
                const enrichedAssignments = await Promise.all(
                    (assignments || []).map(async (assignment) => {
                        const { data: contributor } = await supabase
                            .from('employees')
                            .select('id, full_name, email')
                            .eq('id', assignment.employee_id)
                            .single()
                        
                        return { 
                            ...assignment, 
                            contributor_id: assignment.employee_id,
                            contributor 
                        }
                    })
                )

                return {
                    ...jp,
                    process_lookup_id: processId, // Normalize to process_lookup_id for frontend
                    process,
                    assignments: enrichedAssignments
                }
            })
        )

        const fullJob = {
            ...job,
            job_processes: enrichedJobProcesses
        }

        console.log('Returning job with', enrichedJobProcesses.length, 'processes')

        return NextResponse.json({
            success: true,
            data: fullJob,
        })
    } catch (error: any) {
        console.error('Error in GET /api/jobs/[id]:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// PUT /api/jobs/[id] - Admin or contributor with can_assign_jobs
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }
        const isAdmin = await authClient.from('admins').select('id').eq('id', user.id).maybeSingle().then(({ data }) => !!data)
        const canAssign = isAdmin || await canUserAssignWork(user.id, authClient)
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or contributors with assign permission can update jobs.' }, { status: 403 })
        }

        const body = await request.json()
        const { id } = await params
        const validatedData = updateJobSchema.parse(body)

        const supabase = createServiceRoleClient()

        const { process_ids, cta, mandates, ...jobUpdateData } = validatedData

        // Update job data
        const { data: job, error } = await supabase
            .from('jobs')
            .update(jobUpdateData)
            .eq('id', id)
            .select(`
                *,
                client:clients(id, full_name, company_name)
            `)
            .single()

        if (error) throw error

        // If process_ids provided, update job_processes
        if (process_ids !== undefined && process_ids.length > 0) {
            console.log('=== Updating job processes ===')
            console.log('Job ID:', id)
            console.log('New process_ids:', process_ids)
            
            const processColumn = await getProcessColumnName(supabase)
            console.log('Using column:', processColumn)
            
            // Get existing job_processes
            const { data: existingJP, error: fetchError } = await supabase
                .from('job_processes')
                .select('*')
                .eq('job_id', id)

            if (fetchError) {
                console.error('Error fetching existing job_processes:', fetchError)
            }

            console.log('Existing job_processes:', existingJP)

            const existingProcessIds = (existingJP || []).map(jp => 
                jp.process_lookup_id || jp.process_id
            ).filter(Boolean)

            console.log('Existing process IDs:', existingProcessIds)

            // Find processes to add
            const toAdd = process_ids.filter(pid => !existingProcessIds.includes(pid))
            console.log('Processes to add:', toAdd)
            
            // Find job_processes to remove
            const toRemove = (existingJP || [])
                .filter(jp => {
                    const pid = jp.process_lookup_id || jp.process_id
                    return pid && !process_ids.includes(pid)
                })
                .map(jp => jp.id)
            console.log('Job processes to remove:', toRemove)

            // Add new processes (sequence_number: per-job 1, 2, 3...)
            if (toAdd.length > 0) {
                const maxSeq = (existingJP || []).reduce((max: number, jp: any) => Math.max(max, jp.sequence_number ?? 0), 0)
                const newJP = toAdd.map((processId, index) => ({
                    job_id: id,
                    [processColumn]: processId,
                    status: 'pending',
                    sequence_number: maxSeq + index + 1,
                }))

                console.log('Inserting new job_processes:', newJP)
                const { data: insertedJP, error: insertError } = await supabase
                    .from('job_processes')
                    .insert(newJP)
                    .select()

                if (insertError) {
                    console.error('Error inserting job_processes:', insertError)
                } else {
                    console.log('Successfully inserted:', insertedJP)
                }
            }

            // Remove deselected processes (only if no assignments)
            if (toRemove.length > 0) {
                const { data: hasAssignments } = await supabase
                    .from('job_process_assignments')
                    .select('job_process_id')
                    .in('job_process_id', toRemove)

                const jpWithAssignments = (hasAssignments || []).map(a => a.job_process_id)
                const safeToRemove = toRemove.filter(jpId => !jpWithAssignments.includes(jpId))

                console.log('Safe to remove (no assignments):', safeToRemove)

                if (safeToRemove.length > 0) {
                    const { error: deleteError } = await supabase
                        .from('job_processes')
                        .delete()
                        .in('id', safeToRemove)
                    
                    if (deleteError) {
                        console.error('Error deleting job_processes:', deleteError)
                    } else {
                        console.log('Successfully removed job_processes')
                    }
                }
            }
        }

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

// DELETE /api/jobs/[id] - Admin or contributor with can_assign_jobs
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }
        const isAdmin = await authClient.from('admins').select('id').eq('id', user.id).maybeSingle().then(({ data }) => !!data)
        const canAssign = isAdmin || await canUserAssignWork(user.id, authClient)
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or contributors with assign permission can delete jobs.' }, { status: 403 })
        }

        const { id } = await params

        const supabase = createServiceRoleClient()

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
