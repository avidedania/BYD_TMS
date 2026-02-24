import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'

const createRevisionSchema = z.object({
  is_revision: z.literal(true),
  revision_of_job_process_id: z.string().uuid(),
  job_id: z.string().uuid().optional(), // optional; we copy from source if not provided
  process_id: z.string().uuid().optional(), // optional; we copy from source if not provided
})

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const client_id = searchParams.get('client_id')
        const contributor_id = searchParams.get('contributor_id') || searchParams.get('employee_id')
        const job_id = searchParams.get('job_id')

        const supabase = createServiceRoleClient()

        // Build base query - just get job_processes with all columns
        let query = supabase
            .from('job_processes')
            .select('*')
            .order('created_at', { ascending: false })

        if (job_id) {
            query = query.eq('job_id', job_id)
        }

        const { data: jobProcesses, error } = await query

        if (error) {
            console.error('Error fetching job_processes:', error)
            throw error
        }

        // Enrich each job_process with related data
        const enrichedData = await Promise.all(
            (jobProcesses || []).map(async (jp) => {
                // Get the process ID from whichever column exists
                const processId = jp.process_lookup_id || jp.process_id

                // Get job details
                const { data: job } = await supabase
                    .from('jobs')
                    .select(`
                        id,
                        job_name,
                        job_number,
                        client_id,
                        client:clients(company_name)
                    `)
                    .eq('id', jp.job_id)
                    .single()

                // Filter by client_id if specified
                if (client_id && job?.client_id !== client_id) {
                    return null
                }

                // Get process details
                let process = null
                if (processId) {
                    const { data: processData } = await supabase
                        .from('processes')
                        .select('id, name, sequence_number, description')
                        .eq('id', processId)
                        .single()
                    process = processData
                }

                // Get assignments - select all columns to handle both column names
                const { data: assignments } = await supabase
                    .from('job_process_assignments')
                    .select('*')
                    .eq('job_process_id', jp.id)

                // Filter by contributor_id if specified
                // Handle both column names: contributor_id or employee_id
                if (contributor_id) {
                    const hasContributor = (assignments || []).some(
                        a => (a.contributor_id === contributor_id) || (a.employee_id === contributor_id)
                    )
                    if (!hasContributor) {
                        return null
                    }
                }

                // Get contributor details and assigner (who assigned this) for each assignment
                const enrichedAssignments = await Promise.all(
                    (assignments || []).map(async (assignment) => {
                        // Get contributor ID from whichever column exists
                        const contribId = assignment.contributor_id || assignment.employee_id
                        
                        const { data: contributor } = await supabase
                            .from('employees')
                            .select('id, full_name, email')
                            .eq('id', contribId)
                            .single()

                        // Resolve assigned_by to name and role (admin or contributor)
                        let assigned_by_name: string | null = null
                        let assigned_by_role: 'admin' | 'contributor' | null = null
                        const assignedById = assignment.assigned_by
                        if (assignedById) {
                            const { data: admin } = await supabase
                                .from('admins')
                                .select('id, full_name')
                                .eq('id', assignedById)
                                .single()
                            if (admin?.full_name) {
                                assigned_by_name = admin.full_name
                                assigned_by_role = 'admin'
                            } else {
                                const { data: employee } = await supabase
                                    .from('employees')
                                    .select('id, full_name')
                                    .eq('id', assignedById)
                                    .single()
                                if (employee?.full_name) {
                                    assigned_by_name = employee.full_name
                                    assigned_by_role = 'contributor'
                                }
                            }
                        }
                        
                        return { 
                            ...assignment, 
                            contributor_id: contribId,
                            status: assignment.status || 'pending',
                            progress: assignment.progress ?? 0,
                            priority: assignment.priority || 'medium',
                            contributor,
                            assigned_by_name: assigned_by_name ?? undefined,
                            assigned_by_role: assigned_by_role ?? undefined
                        }
                    })
                )

                return {
                    ...jp,
                    // Normalize to process_lookup_id for frontend compatibility
                    process_lookup_id: processId,
                    job,
                    process,
                    assignments: enrichedAssignments
                }
            })
        )

        // Filter out nulls (entries that didn't match filters)
        const filteredData = enrichedData.filter(item => item !== null)

        // Sort by process sequence_number if available
        filteredData.sort((a, b) => {
            const seqA = a?.process?.sequence_number || 0
            const seqB = b?.process?.sequence_number || 0
            return seqA - seqB
        })

        return NextResponse.json({
            success: true,
            data: filteredData
        })

    } catch (error: any) {
        console.error('Error fetching job processes:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/job-processes - Create a revision job_process (new row, same job + process)
export async function POST(request: Request) {
    try {
        const supabase = createServiceRoleClient()
        const body = await request.json()
        const parsed = createRevisionSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: 'Invalid body. Expected { is_revision: true, revision_of_job_process_id: "uuid" }' },
                { status: 400 }
            )
        }
        const { revision_of_job_process_id } = parsed.data

        // Select all columns - this handles both old schema (without revision columns) and new schema
        const { data: source, error: fetchErr } = await supabase
            .from('job_processes')
            .select('*')
            .eq('id', revision_of_job_process_id)
            .single()

        if (fetchErr) {
            console.error('Error fetching source job process:', fetchErr)
            return NextResponse.json(
                { success: false, error: `Source job process not found: ${fetchErr.message}` },
                { status: 404 }
            )
        }
        
        if (!source) {
            return NextResponse.json(
                { success: false, error: 'Source job process not found' },
                { status: 404 }
            )
        }

        const { data: assignments } = await supabase
            .from('job_process_assignments')
            .select('id, status')
            .eq('job_process_id', revision_of_job_process_id)
        const hasSubmitted = (assignments ?? []).some((a: { status?: string }) => a.status === 'completed')
        if (!hasSubmitted) {
            return NextResponse.json(
                { success: false, error: 'A revision can only be created for a process that has been submitted. At least one contributor must have completed this process.' },
                { status: 400 }
            )
        }

        const processId = source.process_lookup_id ?? source.process_id
        if (!processId) {
            return NextResponse.json(
                { success: false, error: 'Source job process has no process id' },
                { status: 400 }
            )
        }

        const originalIdToCount =
            source.is_revision && source.revision_of_job_process_id
                ? source.revision_of_job_process_id
                : source.id

        const { count } = await supabase
            .from('job_processes')
            .select('*', { count: 'exact', head: true })
            .eq('revision_of_job_process_id', originalIdToCount)

        const revision_number = (count ?? 0) + 1

        const insertPayload: Record<string, unknown> = {
            job_id: source.job_id,
            is_revision: true,
            revision_of_job_process_id: originalIdToCount,
            revision_number,
            status: 'pending',
        }
        if (source.process_lookup_id != null) {
            insertPayload.process_lookup_id = source.process_lookup_id
        }
        if (source.process_id != null) {
            insertPayload.process_id = source.process_id
        }

        const { data: newRow, error: insertErr } = await supabase
            .from('job_processes')
            .insert(insertPayload)
            .select()
            .single()

        if (insertErr) {
            console.error('Error creating revision job_process:', insertErr)
            // Check if it's a missing column error
            if (insertErr.message?.includes('column') && (insertErr.message?.includes('is_revision') || insertErr.message?.includes('revision_of') || insertErr.message?.includes('revision_number'))) {
                return NextResponse.json(
                    { success: false, error: 'Database migration required: Please run the add_job_process_revision_fields.sql migration to enable revisions.' },
                    { status: 500 }
                )
            }
            return NextResponse.json(
                { success: false, error: insertErr.message },
                { status: 500 }
            )
        }

        return NextResponse.json({ success: true, data: newRow })
    } catch (error: any) {
        console.error('Error creating revision:', error)
        return NextResponse.json(
            { success: false, error: error?.message ?? 'Failed to create revision' },
            { status: 500 }
        )
    }
}
