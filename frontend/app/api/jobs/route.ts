import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { canUserAssignWork } from '@/lib/user-type'
import { recordApiMetric } from '@/lib/metrics'
import { getContributorColumnName } from '@/lib/job-process-assignments'

const createJobSchema = z.object({
    job_name: z.string().min(1, 'Job name is required'),
    description: z.string().optional().nullable().transform(v => v ?? undefined),
    client_id: z.string().uuid('Invalid client ID'),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    status: z.enum(['active', 'on_hold', 'completed', 'cancelled']).default('active'),
    brand: z.string().max(100).optional().nullable(),
    medium: z.string().max(50).optional().nullable(),
    size: z.string().max(50).optional().nullable(),
    quantity: z.union([z.number().int().positive(), z.literal(""), z.null()]).optional().transform(val => val === "" || val === null ? undefined : val),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    cta: z.string().max(5000).optional().nullable().transform(v => v ?? undefined),
    mandates: z.string().max(5000).optional().nullable().transform(v => v ?? undefined),
    // Process IDs selected in Step 3 (Select processes); link job to these processes.
    process_ids: z.array(z.string().uuid()).optional(),
})

async function getProcessColumnName(supabase: any): Promise<'process_lookup_id' | 'process_id'> {
    const { error } = await supabase
        .from('job_processes')
        .select('process_lookup_id')
        .limit(1)
    if (error && (error.code === '42703' || error.message?.includes('process_lookup_id'))) {
        return 'process_id'
    }
    return 'process_lookup_id'
}

// GET /api/jobs
export async function GET(request: Request) {
    const startedAt = Date.now()
    try {
        // 🔴 CRITICAL: Add authentication check
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search') || ''
        const client_id = searchParams.get('client_id') || ''
        const status = searchParams.get('status') || ''
        const priority = searchParams.get('priority') || ''
        const includeProcesses = searchParams.get('include_processes') === 'true'
        const includeAssignments = searchParams.get('include_assignments') === 'true'

        const supabase = createServiceRoleClient()
        const processColumn = await getProcessColumnName(supabase)
        const contributorColumn = await getContributorColumnName(supabase)

        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '100', 10)))
        const offset = (page - 1) * limit

        const fullJobsSelect = `
            id, job_number, job_name, description, client_id, start_date, end_date, status, priority,
            brand, medium, size, quantity, cta, mandates, created_at, updated_at,
            client:clients(id, full_name, company_name)
        `
        const legacyJobsSelect = `
            id, job_number, job_name, description, client_id, start_date, end_date, status, priority,
            brand, medium, size, quantity, created_at, updated_at,
            client:clients(id, full_name, company_name)
        `

        const buildJobsQuery = (selectClause: string) => {
            let q = supabase
                .from('jobs')
                .select(selectClause, { count: 'exact' })
                .order('created_at', { ascending: false })
                .range(offset, offset + limit - 1)
            if (search) q = q.or(`job_name.ilike.%${search}%,job_number.ilike.%${search}%`)
            if (client_id) q = q.eq('client_id', client_id)
            if (status) q = q.eq('status', status)
            if (priority) q = q.eq('priority', priority)
            return q
        }

        let { data: jobs, error, count } = await buildJobsQuery(fullJobsSelect)
        if (error && error.code === '42703') {
            // Backward compatibility for DBs that do not yet have cta/mandates columns.
            const fallback = await buildJobsQuery(legacyJobsSelect)
            jobs = fallback.data
            error = fallback.error
            count = fallback.count
        }

        if (error) {
            console.error('Error fetching jobs:', error)
            throw error
        }

        console.log('Fetched jobs:', jobs?.length)

        // Job completion %: count job_processes per job as "done" if process status is done
        // OR if at least one assignment for that process is completed (contributors update assignments, not process status)
        const DONE_STATUSES = ['completed', 'submitted_to_admin', 'submitted_to_client', 'approved']
        const completionByJob: Record<string, number> = {}
        if (jobs && jobs.length > 0) {
            const jobIds = jobs.map((j: any) => j.id)
            const { data: jpList } = await supabase
                .from('job_processes')
                .select('id, job_id, status')
                .in('job_id', jobIds)
            const jpIds = (jpList || []).map((jp: any) => jp.id)
            let completedAssignmentProcessIds = new Set<string>()
            if (jpIds.length > 0) {
                const { data: completedAssignments } = await supabase
                    .from('job_process_assignments')
                    .select('job_process_id')
                    .in('job_process_id', jpIds)
                    .eq('status', 'completed')
                completedAssignmentProcessIds = new Set((completedAssignments || []).map((a: any) => a.job_process_id))
            }
            const byJob: Record<string, { total: number; done: number }> = {}
            ;(jpList || []).forEach((jp: any) => {
                const id = jp.job_id
                if (!byJob[id]) byJob[id] = { total: 0, done: 0 }
                byJob[id].total += 1
                const isDone = DONE_STATUSES.includes(jp.status) || completedAssignmentProcessIds.has(jp.id)
                if (isDone) byJob[id].done += 1
            })
            Object.keys(byJob).forEach((id) => {
                const { total, done } = byJob[id]
                completionByJob[id] = total === 0 ? 0 : Math.round((done / total) * 100)
            })
        }

        let enrichedJobs = (jobs || []).map((j: any) => ({
            ...j,
            completion_percent: completionByJob[j.id] ?? null,
        }))

        if (includeProcesses && jobs && jobs.length > 0) {
            const jobIds = jobs.map((j: any) => j.id)
            
            // Fetch all job_processes for these jobs
            const { data: allJobProcesses, error: jpError } = await supabase
                .from('job_processes')
                .select(
                    processColumn === 'process_lookup_id'
                        ? 'id, job_id, process_lookup_id, status, is_revision, revision_number, revision_of_job_process_id, created_at, updated_at'
                        : 'id, job_id, process_id, status, is_revision, revision_number, revision_of_job_process_id, created_at, updated_at'
                )
                .in('job_id', jobIds)
            
            if (jpError) {
                console.error('Error fetching job_processes:', jpError)
            }
            
            console.log('Fetched job_processes:', allJobProcesses?.length)
            
            // Get all unique process IDs
            const processIds = new Set<string>()
            ;(allJobProcesses || []).forEach((jp: any) => {
                const pid = jp.process_id || jp.process_lookup_id
                if (pid) processIds.add(pid)
            })
            
            // Fetch all processes at once
            let processMap: Record<string, any> = {}
            if (processIds.size > 0) {
                const { data: processes } = await supabase
                    .from('processes')
                    .select('id, name, sequence_number, description')
                    .in('id', Array.from(processIds))
                
                if (processes) {
                    processes.forEach((p: any) => {
                        processMap[p.id] = p
                    })
                }
                console.log('Fetched processes:', processes?.length)
            }
            
            // If including assignments, fetch them
            let assignmentsByJobProcess: Record<string, any[]> = {}
            let contributorMap: Record<string, any> = {}
            
            if (includeAssignments && allJobProcesses && allJobProcesses.length > 0) {
                const jpIds = allJobProcesses.map((jp: any) => jp.id)
                
                const { data: allAssignments, error: assignError } = await supabase
                    .from('job_process_assignments')
                    .select(
                        contributorColumn === 'employee_id'
                            ? 'id, job_process_id, employee_id, status, progress, priority, start_date, end_date, created_at, updated_at'
                            : 'id, job_process_id, contributor_id, status, progress, priority, start_date, end_date, created_at, updated_at'
                    )
                    .in('job_process_id', jpIds)
                
                if (assignError) {
                    console.error('Error fetching assignments:', assignError)
                }
                
                console.log('Fetched assignments:', allAssignments?.length)
                
                // Group assignments by job_process_id
                ;(allAssignments || []).forEach((a: any) => {
                    if (!assignmentsByJobProcess[a.job_process_id]) {
                        assignmentsByJobProcess[a.job_process_id] = []
                    }
                    assignmentsByJobProcess[a.job_process_id].push(a)
                })
                
                // Get contributor details
                const contributorIds = new Set<string>()
                ;(allAssignments || []).forEach((a: any) => {
                    const cid = a.contributor_id || a.employee_id
                    if (cid) contributorIds.add(cid)
                })
                
                if (contributorIds.size > 0) {
                    const { data: contributors } = await supabase
                        .from('employees')
                        .select('id, full_name, email')
                        .in('id', Array.from(contributorIds))
                    
                    if (contributors) {
                        contributors.forEach((c: any) => {
                            contributorMap[c.id] = c
                        })
                    }
                }
            }
            
            // Group job_processes by job_id
            const jpByJobId: Record<string, any[]> = {}
            ;(allJobProcesses || []).forEach((jp: any) => {
                if (!jpByJobId[jp.job_id]) {
                    jpByJobId[jp.job_id] = []
                }
                
                const processId = jp.process_id || jp.process_lookup_id
                const enrichedJP = {
                    ...jp,
                    process: processMap[processId] || null,
                    assignments: includeAssignments 
                        ? (assignmentsByJobProcess[jp.id] || []).map((a: any) => {
                            const contribId = a.contributor_id || a.employee_id
                            return {
                                ...a,
                                contributor_id: contribId,
                                contributor: contributorMap[contribId] || null
                            }
                        })
                        : []
                }
                
                jpByJobId[jp.job_id].push(enrichedJP)
            })
            
            // Merge job_processes into jobs (keep completion_percent from enrichedJobs)
            enrichedJobs = jobs.map((job: any) => ({
                ...job,
                job_processes: jpByJobId[job.id] || [],
                completion_percent: completionByJob[job.id] ?? null,
            }))
        }

        const responseBody = {
            success: true,
            data: enrichedJobs,
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit)
        }
        await recordApiMetric({
            endpoint: '/api/jobs',
            method: 'GET',
            status_code: 200,
            duration_ms: Date.now() - startedAt,
            row_count: enrichedJobs.length,
            payload_bytes: JSON.stringify(responseBody).length,
        })
        return NextResponse.json(responseBody)
    } catch (error: any) {
        console.error('Error fetching jobs:', error)
        await recordApiMetric({
            endpoint: '/api/jobs',
            method: 'GET',
            status_code: 500,
            duration_ms: Date.now() - startedAt,
            error: error?.message,
        })
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// Helper to insert job_processes. Uses minimal columns so it works across schema versions.
// Some DBs have only job_id + process_lookup_id (restructure_hierarchy); others add status, sequence_number later.
async function insertJobProcesses(supabase: any, jobId: string, processIds: string[]) {
    // 1) Minimal insert: only job_id + process_lookup_id (no status, no sequence_number).
    //    This matches the base table and avoids "Could not find sequence_number/status column" in schema cache.
    const minimalLookup = processIds.map((processId: string) => ({
        job_id: jobId,
        process_lookup_id: processId,
    }))

    console.log('Attempting insert with process_lookup_id (minimal columns)...')
    let { data, error } = await supabase
        .from('job_processes')
        .insert(minimalLookup)
        .select()

    if (error) {
        console.log('process_lookup_id failed:', error.message, 'code:', error.code)
        const isColumnMissing = error.code === '42703' || (error.message && (
            (error.message.includes('process_lookup_id') || error.message.includes("'process_lookup_id'")) ||
            (error.message.includes('column') && (error.message.includes('does not exist') || error.message.includes('schema cache')))
        ))
        if (isColumnMissing) {
            console.log('Attempting insert with process_id (minimal columns)...')
            const minimalId = processIds.map((processId: string) => ({
                job_id: jobId,
                process_id: processId,
            }))
            const result = await supabase
                .from('job_processes')
                .insert(minimalId)
                .select()
            data = result.data
            error = result.error
            if (error) console.log('process_id insert failed:', error.message)
        }
    }

    return { data, error }
}

// POST /api/jobs - Admin or contributor with can_assign_jobs
export async function POST(request: Request) {
    try {
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }
        const isAdmin = await authClient.from('admins').select('id').eq('id', user.id).maybeSingle().then(({ data }) => !!data)
        const canAssign = isAdmin || await canUserAssignWork(user.id, authClient)
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or contributors with assign permission can create jobs.' }, { status: 403 })
        }

        const body = await request.json()
        console.log('=== POST /api/jobs ===')
        console.log('Received body:', JSON.stringify(body, null, 2))
        
        const validatedData = createJobSchema.parse(body)

        const supabase = createServiceRoleClient()

        const { process_ids: rawProcessIds, cta, mandates, ...jobData } = validatedData
        // Normalize: ensure we always have an array of UUIDs for linking (from Step 3 selection).
        const process_ids = Array.isArray(rawProcessIds) ? rawProcessIds.filter((id): id is string => typeof id === 'string' && id.length > 0) : []
        console.log('Process IDs to link:', process_ids.length, process_ids)

        // Generate job number in 3-digit sequence + MM-YYYY format (e.g. 001-02-2026)
        const now = new Date()
        const mm = String(now.getMonth() + 1).padStart(2, '0')
        const yyyy = String(now.getFullYear())
        const monthYearSuffix = `${mm}-${yyyy}`

        // Find existing jobs for this client + month-year to determine next sequence number
        const { data: existingJobs, error: countError } = await supabase
            .from('jobs')
            .select('job_number')
            .eq('client_id', jobData.client_id)
            .like('job_number', `%-${monthYearSuffix}`)

        let sequence = 1
        if (!countError && existingJobs && existingJobs.length > 0) {
            const numbers = existingJobs
                .map(j => {
                    const match = j.job_number?.match(/^(\d+)-\d{2}-\d{4}$/)
                    return match ? parseInt(match[1], 10) : 0
                })
                .filter(n => !isNaN(n) && n > 0)

            if (numbers.length > 0) {
                sequence = Math.max(...numbers) + 1
            }
        }

        const jobNumber = `${String(sequence).padStart(3, '0')}-${monthYearSuffix}`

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

        // Create job_processes entries for selected processes (from Step 3). Step 4 will assign contributors to these.
        if (process_ids.length > 0) {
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
            }
            console.log('Successfully linked processes:', insertedProcesses?.length || 0)
            // Enrich job_processes with process details so the client can show them in Step 4 without a separate fetch
            if (insertedProcesses && insertedProcesses.length > 0) {
                const enrichedJobProcesses = await Promise.all(
                    insertedProcesses.map(async (jp: { id: string; job_id: string; process_lookup_id?: string; process_id?: string }) => {
                        const processId = jp.process_lookup_id || jp.process_id
                        let process = null
                        if (processId) {
                            const { data: processData } = await supabase
                                .from('processes')
                                .select('id, name, sequence_number')
                                .eq('id', processId)
                                .single()
                            process = processData
                        }
                        return {
                            ...jp,
                            process_lookup_id: processId || jp.process_lookup_id,
                            process,
                        }
                    })
                )
                return NextResponse.json({
                    success: true,
                    data: { ...job, job_processes: enrichedJobProcesses },
                }, { status: 201 })
            }
        }

        // No process_ids provided or insert returned no rows; Step 4 will need to fetch or show empty list.
        const warning = process_ids.length === 0
            ? 'No processes were sent with the request. Select processes in Step 3 before continuing.'
            : null
        return NextResponse.json({
            success: true,
            data: job,
            ...(warning && { warning }),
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
