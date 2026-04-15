/**
 * Aggregates process-linked files from the attachments table, time entry paths,
 * and assignment completion paths (same sources as contributor Team work).
 */

export type AggregatedAttachmentSource = 'Process' | 'Time Log' | 'Completion' | 'Job'

export interface AggregatedAttachmentItem {
    id: string
    file_name: string
    storage_path: string
    file_type?: string
    file_size?: number
    created_at?: string
    uploaded_by?: string
    source: AggregatedAttachmentSource
    job_process_name?: string // Added to show which stage it belongs to
    job_process_id?: string
    employee_name?: string
}

export function getPublicAttachmentUrl(storagePath: string): string {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
    return `${base}/storage/v1/object/public/attachments/${storagePath}`
}

function dedupeByStoragePath(items: AggregatedAttachmentItem[]): AggregatedAttachmentItem[] {
    const seen = new Set<string>()
    return items.filter((att) => {
        if (seen.has(att.storage_path)) return false
        seen.add(att.storage_path)
        return true
    })
}

export interface FetchAggregatedOptions {
    /** When set (e.g. Team work after loading time entries), skips a duplicate time-entries fetch */
    timeEntriesData?: any[]
}

/**
 * Client-side: loads unified attachment list (browser fetch).
 * Can be used for a single process OR an entire job.
 */
export async function fetchUnifiedAttachments(
    params: { jobProcessId?: string; jobId?: string; taskId?: string },
    options?: FetchAggregatedOptions
): Promise<AggregatedAttachmentItem[]> {
    const { jobProcessId, jobId, taskId } = params
    if (!jobProcessId && !jobId && !taskId) return []

    const all: AggregatedAttachmentItem[] = []

    // 1. Fetch from 'attachments' table (Direct uploads)
    try {
        let query = ""
        if (taskId) query = `task_id=${taskId}`
        else query = jobId ? `job_id=${jobId}` : `job_process_id=${jobProcessId}`
        
        const attRes = await fetch(`/api/attachments?${query}`)
        const attData = await attRes.json()
        if (attData.success && attData.data) {
            attData.data.forEach((att: any) => {
                all.push({
                    ...att,
                    source: att.job_process_id ? 'Process' : 'Job',
                })
            })
        }
    } catch (e) { console.error('Error fetching direct attachments:', e) }

    // 2. Fetch Completion attachments (from job_process_assignments)
    try {
        const query = jobId ? `job_id=${jobId}` : `job_process_id=${jobProcessId}`
        const assignRes = await fetch(`/api/job-process-assignments?${query}`)
        const assignData = await assignRes.json()
        if (assignData.success && assignData.data) {
            assignData.data.forEach((assignment: any) => {
                if (assignment.completion_attachments && Array.isArray(assignment.completion_attachments)) {
                    assignment.completion_attachments.forEach((path: string) => {
                        const fileName = getFileNameFromPath(path);
                        all.push({
                            id: `completion-${assignment.id}-${path}`,
                            file_name: fileName,
                            storage_path: path,
                            created_at: assignment.completed_at || assignment.updated_at,
                            source: 'Completion',
                            job_process_name: assignment.job_process?.process_lookup?.name || assignment.job_process?.process?.name,
                            job_process_id: assignment.job_process_id,
                        })
                    })
                }
            })
        }
    } catch (e) { console.error('Error fetching completion attachments:', e) }

    // 3. Fetch Time Log attachments
    try {
        const query = jobId ? `job_id=${jobId}` : `job_process_id=${jobProcessId}`
        const teRes = await fetch(`/api/time-entries?${query}`)
        const teData = await teRes.json()
        if (teData.success && teData.data) {
            teData.data.forEach((entry: any) => {
                if (entry.attachments && Array.isArray(entry.attachments)) {
                    entry.attachments.forEach((path: string) => {
                        const fileName = getFileNameFromPath(path);
                        all.push({
                            id: `timelog-${entry.id}-${path}`,
                            file_name: fileName,
                            storage_path: path,
                            created_at: entry.end_time || entry.start_time,
                            source: 'Time Log',
                            job_process_name: entry.job_process?.process_lookup?.name || entry.job_process?.process?.name,
                            job_process_id: entry.job_process_id,
                            employee_name: entry.employee?.full_name,
                        })
                    })
                }
            })
        }
    } catch (e) { console.error('Error fetching time log attachments:', e) }

    return dedupeByStoragePath(all).sort((a, b) => {
        const da = a.created_at ? new Date(a.created_at).getTime() : 0
        const db = b.created_at ? new Date(b.created_at).getTime() : 0
        return db - da // Newest first
    })
}

/** Legacy wrapper to keep existing code working */
export async function fetchAggregatedProcessAttachments(
    jobProcessId: string,
    options?: FetchAggregatedOptions
): Promise<AggregatedAttachmentItem[]> {
    return fetchUnifiedAttachments({ jobProcessId }, options)
}

export type AttachmentSummaryMap = Record<string, { count: number; hasAttachments: boolean }>

/**
 * Server-side: unique storage_path counts per job_process_id (Supabase service client).
 */
export async function getAttachmentSummaryForJobProcessIds(
    supabase: { from: (t: string) => any },
    jobProcessIds: string[]
): Promise<AttachmentSummaryMap> {
    const empty: AttachmentSummaryMap = {}
    if (jobProcessIds.length === 0) return empty

    const pathSets = new Map<string, Set<string>>()
    for (const id of jobProcessIds) {
        pathSets.set(id, new Set())
    }

    const { data: directRows } = await supabase
        .from('attachments')
        .select('job_process_id, storage_path')
        .in('job_process_id', jobProcessIds)

    for (const row of directRows || []) {
        const jpId = row.job_process_id as string
        const path = row.storage_path as string
        if (jpId && path && pathSets.has(jpId)) {
            pathSets.get(jpId)!.add(path)
        }
    }

    const { data: assignmentRows } = await supabase
        .from('job_process_assignments')
        .select('id, job_process_id, completion_attachments')
        .in('job_process_id', jobProcessIds)

    const assignmentIdToJp = new Map<string, string>()
    const allAssignmentIds: string[] = []

    for (const row of assignmentRows || []) {
        const jpId = row.job_process_id as string
        const aid = row.id as string
        if (aid && jpId) {
            assignmentIdToJp.set(aid, jpId)
            allAssignmentIds.push(aid)
        }
        const arr = row.completion_attachments
        if (!jpId || !pathSets.has(jpId) || !Array.isArray(arr)) continue
        for (const path of arr) {
            if (typeof path === 'string' && path) pathSets.get(jpId)!.add(path)
        }
    }

    if (allAssignmentIds.length > 0) {
        const { data: timeRows } = await supabase
            .from('time_entries')
            .select('job_process_assignment_id, attachments')
            .in('job_process_assignment_id', allAssignmentIds)

        for (const row of timeRows || []) {
            const aid = row.job_process_assignment_id as string
            const jpId = aid ? assignmentIdToJp.get(aid) : undefined
            const arr = row.attachments
            if (!jpId || !pathSets.has(jpId) || !Array.isArray(arr)) continue
            for (const path of arr) {
                if (typeof path === 'string' && path) pathSets.get(jpId)!.add(path)
            }
        }
    }

    const result: AttachmentSummaryMap = {}
    for (const id of jobProcessIds) {
        const set = pathSets.get(id) || new Set()
        const count = set.size
        result[id] = { count, hasAttachments: count > 0 }
    }
    return result
}

/** Extract filename from path, handling our unique prefix and fallback for old files */
function getFileNameFromPath(path: string): string {
    const raw = path.split('/').pop() || 'attachment';
    // If it contains our unique separator, use the second part
    if (raw.includes('___')) {
        return raw.split('___').slice(1).join('___');
    }
    // Fallback for legacy randomized names: if it looks like timestamp-random_abcd...
    // we can't do much, so just return it as is.
    return raw;
}
