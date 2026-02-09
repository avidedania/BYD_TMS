import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityLogger, getCurrentUserInfo, logActivity } from '@/lib/activity-logger';
import { createNotification, createNotifications } from '@/lib/notifications';

const updateStatusSchema = z.object({
    status: z.enum([
        'pending',
        'in_progress',
        'completed',
        'submitted_to_admin',
        'submitted_to_client',
        'approved',
        'revision_requested'
    ]),
    comment: z.string().optional(), // For rejection reason or submission note
});

// PATCH /api/job-processes/[id]/status
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json();
        const { id } = await params;
        const { status, comment } = updateStatusSchema.parse(body);

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        );

        // Update status
        const { data: jobProcess, error } = await supabase
            .from('job_processes')
            .update({
                status,
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .select(`
                id, 
                job_id,
                process_lookup_id,
                processes:process_lookup_id(name)
            `)
            .single();

        if (error) throw error;

        // If comment provided, add it
        if (comment) {
            const userInfo = await getCurrentUserInfo();
            // We need a user ID for the comment. 
            // If generic auth, we might fallback to system or require user header?
            // ActivityLogger gets user info from headers/cookies ideally.
            // For now, let's assume we can get it or use a separate API for comments.
            // Actually, we should allow adding comment here if possible.

            if (userInfo) {
                await supabase.from('comments').insert({
                    job_process_id: id,
                    content: comment,
                    user_id: userInfo.id,
                    user_type: userInfo.type,
                    job_id: jobProcess.job_id, // Inherit job_id
                });
            }
        }

        // Log Activity
        const userInfo = await getCurrentUserInfo();
        if (userInfo) {
            await logActivity({
                action: 'process_status_update',
                entity_type: 'job_process',
                entity_id: id,
                metadata: {
                    process_name: (jobProcess.processes as any)?.name || 'Process',
                    new_status: status,
                    comment: comment
                },
                user_id: userInfo.id,
                user_type: userInfo.type as any,
            });
        }

        // Notify relevant parties
        // If status is 'submitted_to_client', notify client
        // If 'submitted_to_admin', notify admin (implied, orspecific admins)
        // If 'approved'/'revision_requested', notify employee(s) working on it?

        if (['submitted_to_client', 'approved', 'revision_requested'].includes(status)) {
            const { data: job } = await supabase
                .from('jobs')
                .select('client_id, job_name')
                .eq('id', jobProcess.job_id)
                .single();

            if (job) {
                const processName = (jobProcess.processes as any)?.name || 'Process';

                if (status === 'submitted_to_client' && job.client_id) {
                    await createNotification({
                        userId: job.client_id,
                        type: 'status_change',
                        title: 'Approval Requested',
                        message: `Process '${processName}' in job '${job.job_name}' is ready for your review.`,
                        link: `/client_dashboard/jobs?id=${jobProcess.job_id}`
                    });
                } else if (['approved', 'revision_requested'].includes(status)) {
                    // Notify employees assigned to tasks in this process?
                    // For now, simpler: Notify admins or just rely on dashboard status. 
                    // Let's notify the one who updated it? No, that's self.
                    // Notify admins maybe?
                }
            }
        }

        return NextResponse.json({
            success: true,
            data: jobProcess,
        });

    } catch (error: any) {
        console.error('Error updating job process status:', error);

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.issues[0].message },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
