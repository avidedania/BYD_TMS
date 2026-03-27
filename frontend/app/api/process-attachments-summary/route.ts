import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { getAttachmentSummaryForJobProcessIds } from '@/lib/process-attachments'

const bodySchema = z.object({
    job_process_ids: z.array(z.string().uuid()).max(500),
})

/** POST /api/process-attachments-summary — batch unique attachment counts per job_process_id */
export async function POST(request: NextRequest) {
    try {
        const authClient = await createClient()
        const {
            data: { user },
            error: authError,
        } = await authClient.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
        }

        const json = await request.json()
        const parsed = bodySchema.safeParse(json)
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: 'Invalid body: expected { job_process_ids: uuid[] }' },
                { status: 400 }
            )
        }

        const ids = parsed.data.job_process_ids
        if (ids.length === 0) {
            return NextResponse.json({ success: true, data: {} })
        }

        const supabase = createServiceRoleClient()
        const summary = await getAttachmentSummaryForJobProcessIds(supabase, ids)

        return NextResponse.json({ success: true, data: summary })
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        console.error('process-attachments-summary:', error)
        return NextResponse.json({ success: false, error: message }, { status: 500 })
    }
}
