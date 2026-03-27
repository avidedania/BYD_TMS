/**
 * Aggregates process-linked files from the attachments table, time entry paths,
 * and assignment completion paths (same sources as contributor Team work).
 */

export type AggregatedAttachmentSource = 'Process' | 'Time Log' | 'Completion'

export interface AggregatedAttachmentItem {
    id: string
    file_name: string
    storage_path: string
    file_type?: string
    file_size?: number
    created_at?: string
    uploaded_by?: string
    source: AggregatedAttachmentSource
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
 * Client-side: loads full attachment list for one job process (browser fetch).
 */
export async function fetchAggregatedProcessAttachments(
    jobProcessId: string,
    options?: FetchAggregatedOptions
): Promise<AggregatedAttachmentItem[]> {
    const all: AggregatedAttachmentItem[] = []

    try {
        const attRes = await fetch(`/api/attachments?job_process_id=${jobProcessId}`)
        const attData = await attRes.json()
        if (attData.success && attData.data) {
            attData.data.forEach((att: Record<string, unknown>) => {
                const row = att as unknown as AggregatedAttachmentItem
                all.push({
                    ...row,
                    source: 'Process',
                })
            })
        }
    } catch {
        // ignore
    }

    let timeEntriesData: any[] = options?.timeEntriesData ?? []
    if (!options?.timeEntriesData) {
        try {
            const teRes = await fetch(`/api/time-entries?job_process_id=${jobProcessId}`)
            const teData = await teRes.json()
            if (teData.success && teData.data) {
                timeEntriesData = teData.data
            }
        } catch {
            // ignore
        }
    }

    timeEntriesData.forEach((entry: { id: string; attachments?: string[]; end_time?: string; start_time?: string }) => {
        if (entry.attachments && Array.isArray(entry.attachments)) {
            entry.attachments.forEach((path: string, idx: number) => {
                const fileName = path.split('/').pop() || `attachment-${idx}`
                all.push({
                    id: `time-${entry.id}-${idx}`,
                    file_name: fileName,
                    storage_path: path,
                    source: 'Time Log',
                    created_at: entry.end_time || entry.start_time,
                })
            })
        }
    })

    try {
        const assignRes = await fetch(`/api/job-process-assignments?job_process_id=${jobProcessId}`)
        const assignData = await assignRes.json()
        if (assignData.success && assignData.data) {
            assignData.data.forEach((assignment: { id: string; completion_attachments?: string[]; completed_at?: string; updated_at?: string }) => {
                if (assignment.completion_attachments && Array.isArray(assignment.completion_attachments)) {
                    assignment.completion_attachments.forEach((path: string, idx: number) => {
                        const fileName = path.split('/').pop() || `attachment-${idx}`
                        all.push({
                            id: `completion-${assignment.id}-${idx}`,
                            file_name: fileName,
                            storage_path: path,
                            source: 'Completion',
                            created_at: assignment.completed_at || assignment.updated_at,
                        })
                    })
                }
            })
        }
    } catch {
        // ignore
    }

    return dedupeByStoragePath(all)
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
