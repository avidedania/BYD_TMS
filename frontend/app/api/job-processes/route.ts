import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { getContributorColumnName } from '@/lib/job-process-assignments'
import { getAttachmentSummaryForJobProcessIds } from '@/lib/process-attachments'
import { getCurrentUserInfo, logActivity } from '@/lib/activity-logger'
import { recordApiMetric } from '@/lib/metrics'

const createRevisionSchema = z.object({
  is_revision: z.literal(true),
  revision_of_job_process_id: z.string().uuid(),
  job_id: z.string().uuid().optional(), // optional; we copy from source if not provided
  process_id: z.string().uuid().optional(), // optional; we copy from source if not provided
  assignment: z.object({
    contributor_id: z.string().uuid(),
    description: z.string().nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
  }).optional(),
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
        const client_id = searchParams.get('client_id')
        const contributor_id = searchParams.get('contributor_id') || searchParams.get('employee_id')
        const job_id = searchParams.get('job_id')
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)))
        const offset = (page - 1) * limit
        const include_attachment_summary = searchParams.get('include_attachment_summary') === 'true'

        const supabase = createServiceRoleClient()
        const contributorCol = await getContributorColumnName(supabase)
        const processColumn = await getProcessColumnName(supabase)

        // Build base query
        const baseSelect =
            processColumn === 'process_lookup_id'
                ? 'id, job_id, process_lookup_id, status, is_revision, revision_number, revision_of_job_process_id, created_at, updated_at'
                : 'id, job_id, process_id, status, is_revision, revision_number, revision_of_job_process_id, created_at, updated_at'
        let query = supabase
            .from('job_processes')
            .select(baseSelect)
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (job_id) {
            query = query.eq('job_id', job_id)
        }

        const { data: jobProcesses, error } = await query

        if (error) {
            console.error('Error fetching job_processes:', error)
            throw error
        }

        const list = jobProcesses || []
        if (list.length === 0) {
            return NextResponse.json({ success: true, data: [] })
        }

        const jobIds = Array.from(new Set(list.map((jp: any) => jp.job_id).filter(Boolean)))
        const processIds = Array.from(
            new Set(list.map((jp: any) => jp.process_lookup_id || jp.process_id).filter(Boolean))
        )
        const jpIds = list.map((jp: any) => jp.id)

        // Jobs + processes + assignments in batched queries
        const [{ data: jobs }, { data: processes }, { data: allAssignments }] = await Promise.all([
            supabase
                .from('jobs')
                .select('id, job_name, job_number, client_id, client:clients(company_name)')
                .in('id', jobIds),
            processIds.length > 0
                ? supabase
                    .from('processes')
                    .select('id, name, sequence_number, description')
                    .in('id', processIds)
                : Promise.resolve({ data: [] as any[] }),
            jpIds.length > 0
                ? (() => {
                    let q = supabase
                        .from('job_process_assignments')
                        .select('*')
                        .in('job_process_id', jpIds)
                    if (contributor_id) q = q.eq(contributorCol, contributor_id)
                    return q
                })()
                : Promise.resolve({ data: [] as any[] }),
        ])

        const jobsById = new Map((jobs || []).map((j: any) => [j.id, j]))
        const processesById = new Map((processes || []).map((p: any) => [p.id, p]))

        const contributorIds = new Set<string>()
        const assignedByIds = new Set<string>()
        const assignmentsByJP = new Map<string, any[]>()
        ;(allAssignments || []).forEach((a: any) => {
            const cid = a[contributorCol] || a.contributor_id || a.employee_id
            if (cid) contributorIds.add(cid)
            if (a.assigned_by) assignedByIds.add(a.assigned_by)
            if (!assignmentsByJP.has(a.job_process_id)) assignmentsByJP.set(a.job_process_id, [])
            assignmentsByJP.get(a.job_process_id)!.push(a)
        })

        const [{ data: contributors }, { data: admins }, { data: assignerEmployees }] = await Promise.all([
            contributorIds.size > 0
                ? supabase.from('employees').select('id, full_name, email').in('id', Array.from(contributorIds))
                : Promise.resolve({ data: [] as any[] }),
            assignedByIds.size > 0
                ? supabase.from('admins').select('id, full_name').in('id', Array.from(assignedByIds))
                : Promise.resolve({ data: [] as any[] }),
            assignedByIds.size > 0
                ? supabase.from('employees').select('id, full_name').in('id', Array.from(assignedByIds))
                : Promise.resolve({ data: [] as any[] }),
        ])

        const contributorsById = new Map((contributors || []).map((c: any) => [c.id, c]))
        const adminsById = new Map((admins || []).map((a: any) => [a.id, a]))
        const assignerEmployeesById = new Map((assignerEmployees || []).map((e: any) => [e.id, e]))

        const enrichedData = list
            .map((jp: any) => {
                const processId = jp.process_lookup_id || jp.process_id
                const job = jobsById.get(jp.job_id) || null
                if (client_id && job?.client_id !== client_id) return null

                const rawAssignments = assignmentsByJP.get(jp.id) || []
                if (contributor_id && rawAssignments.length === 0) return null

                const enrichedAssignments = rawAssignments.map((assignment: any) => {
                    const contribId = assignment[contributorCol] || assignment.contributor_id || assignment.employee_id
                    const assignedById = assignment.assigned_by
                    const admin = assignedById ? adminsById.get(assignedById) : null
                    const employee = assignedById ? assignerEmployeesById.get(assignedById) : null
                    return {
                        ...assignment,
                        contributor_id: contribId,
                        status: assignment.status || 'pending',
                        progress: assignment.progress ?? 0,
                        priority: assignment.priority || 'medium',
                        contributor: contribId ? contributorsById.get(contribId) || null : null,
                        assigned_by_name: admin?.full_name || employee?.full_name || undefined,
                        assigned_by_role: admin ? 'admin' : employee ? 'contributor' : undefined,
                    }
                })

                return {
                    ...jp,
                    process_lookup_id: processId,
                    job,
                    process: processId ? processesById.get(processId) || null : null,
                    assignments: enrichedAssignments,
                }
            })
            .filter(Boolean)

        // Sort by process sequence_number if available
        enrichedData.sort((a: any, b: any) => {
            const seqA = a?.process?.sequence_number || 0
            const seqB = b?.process?.sequence_number || 0
            return seqA - seqB
        })

        let dataWithSummary: any[] = enrichedData
        if (include_attachment_summary && enrichedData.length > 0) {
            const jpIdsForSummary = enrichedData.map((row: any) => row.id).filter(Boolean)
            const summary = await getAttachmentSummaryForJobProcessIds(supabase, jpIdsForSummary)
            dataWithSummary = enrichedData.map((row: any) => {
                const s = summary[row.id]
                return {
                    ...row,
                    attachment_count: s?.count ?? 0,
                    has_attachments: s?.hasAttachments ?? false,
                }
            })
        }

        const responseBody = {
            success: true,
            data: dataWithSummary
        }
        await recordApiMetric({
            endpoint: '/api/job-processes',
            method: 'GET',
            status_code: 200,
            duration_ms: Date.now() - startedAt,
            row_count: dataWithSummary.length,
            payload_bytes: JSON.stringify(responseBody).length,
        })
        return NextResponse.json(responseBody)

    } catch (error: any) {
        console.error('Error fetching job processes:', error)
        await recordApiMetric({
            endpoint: '/api/job-processes',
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

// POST /api/job-processes - Create a revision job_process (new row, same job + process)
export async function POST(request: Request) {
    try {
        // 🔴 CRITICAL: Add authentication check
        const authClient = await createClient()
        const { data: { user }, error: authError } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }

        const supabase = createServiceRoleClient()
        const body = await request.json()
        const parsed = createRevisionSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: 'Invalid body. Expected { is_revision: true, revision_of_job_process_id: "uuid" }' },
                { status: 400 }
            )
        }
        const { revision_of_job_process_id, assignment } = parsed.data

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
            if (insertErr.code === '23505' || insertErr.message?.toLowerCase().includes('duplicate key')) {
                return NextResponse.json(
                    { success: false, error: 'Revision was created at the same time by another request. Please try again.' },
                    { status: 409 }
                )
            }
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

        if (assignment?.contributor_id) {
            const contributorCol = await getContributorColumnName(supabase)
            const assignmentInsertData: Record<string, unknown> = {
                job_process_id: newRow.id,
                [contributorCol]: assignment.contributor_id,
                description: assignment.description ?? null,
                priority: assignment.priority ?? 'medium',
                start_date: assignment.start_date ?? null,
                end_date: assignment.end_date ?? null,
            }

            const { error: assignmentError } = await supabase
                .from('job_process_assignments')
                .insert(assignmentInsertData)

            if (assignmentError) {
                console.error('Error creating assignment for revision:', assignmentError)
                return NextResponse.json(
                    { success: false, error: assignmentError.message || 'Revision created but assignment failed' },
                    { status: 500 }
                )
            }
        }

        const userInfo = await getCurrentUserInfo()
        if (userInfo) {
            await logActivity({
                user_id: userInfo.id,
                user_type: userInfo.type,
                action: 'revision_created',
                entity_type: 'job_process',
                entity_id: newRow.id,
                entity_name: `Revision ${newRow.revision_number ?? ''}`.trim(),
                description: `Created revision ${newRow.revision_number ?? ''} for job process ${originalIdToCount}`.trim(),
                metadata: {
                    source_job_process_id: revision_of_job_process_id,
                    original_job_process_id: originalIdToCount,
                    revision_job_process_id: newRow.id,
                    revision_number: newRow.revision_number,
                    job_id: newRow.job_id,
                    process_lookup_id: newRow.process_lookup_id ?? null,
                    process_id: newRow.process_id ?? null,
                },
            })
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
