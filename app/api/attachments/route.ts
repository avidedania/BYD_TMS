import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityLogger, getCurrentUserInfo } from '@/lib/activity-logger';
import { createNotifications } from '@/lib/notifications';

// GET /api/attachments?task_id=... or ?job_id=...
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);
        const task_id = searchParams.get('task_id');
        const job_id = searchParams.get('job_id');

        if (!task_id && !job_id) {
            return NextResponse.json(
                { success: false, error: 'task_id or job_id is required' },
                { status: 400 }
            );
        }

        let query = supabase
            .from('attachments')
            .select(`
                *,
                uploader:uploaded_by (
                    id,
                    email
                )
            `) // Note: 'uploaded_by' links to auth.users, might not have 'email' directly accessible depending on permissions. 
            // Ideally we should link to employee/client/admin tables or just trust auth.users metadata if exposed.
            // For now, let's just get the attachment data. fetch uploader details separately if needed or via public profile view.
            .order('created_at', { ascending: false });

        if (task_id) {
            query = query.eq('task_id', task_id);
        } else if (job_id) {
            query = query.eq('job_id', job_id);
        }

        const { data, error } = await query;

        if (error) throw error;

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error('Error fetching attachments:', error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// POST /api/attachments
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const body = await request.json();

        // We expect the File to be uploaded to Storage directly from Client (Secure & Faster),
        // and this API just records the metadata in the DB.
        // OR we handle upload here. Recommended: Client uploads to Storage, then calls this API to save metadata.

        const schema = z.object({
            task_id: z.string().uuid().optional(),
            job_id: z.string().uuid().optional(),
            file_name: z.string().min(1),
            file_size: z.number().int().nonnegative(),
            file_type: z.string(),
            storage_path: z.string().min(1),
        });

        const validatedData = schema.parse(body);

        if (!validatedData.task_id && !validatedData.job_id) {
            return NextResponse.json(
                { success: false, error: 'task_id or job_id is required' },
                { status: 400 }
            );
        }

        const userInfo = await getCurrentUserInfo();
        if (!userInfo) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { data, error } = await supabase
            .from('attachments')
            .insert({
                ...validatedData,
                uploaded_by: userInfo.id
            })
            .select()
            .single();

        if (error) throw error;

        // Log Activity
        await ActivityLogger.fileUploaded(
            validatedData.file_name,
            validatedData.task_id ? 'task' : 'job',
            (validatedData.task_id || validatedData.job_id)!,
            userInfo.id,
            userInfo.type
        );

        // Notify relevant users
        // If task attachment -> notify task assignees
        // If job attachment -> notify client? or admins?
        try {
            let recipients: string[] = [];
            let itemName = "";
            let link = "";

            if (validatedData.task_id) {
                const { data: assignments } = await supabase
                    .from("task_assignments")
                    .select("assigned_to")
                    .eq("task_id", validatedData.task_id);

                if (assignments) {
                    recipients = assignments.map(a => a.assigned_to);
                }
                const { data: task } = await supabase.from('tasks').select('task_name').eq('id', validatedData.task_id).single();
                itemName = task?.task_name || "a task";
                link = `/admin_dashboard/tasks?edit=${validatedData.task_id}`;
            } else if (validatedData.job_id) {
                const { data: job } = await supabase.from('jobs').select('job_name, client_id').eq('id', validatedData.job_id).single();
                itemName = job?.job_name || "a job";
                if (job?.client_id) recipients.push(job.client_id);
                link = `/admin_dashboard/jobs?edit=${validatedData.job_id}`;
            }

            recipients = [...new Set(recipients)].filter(id => id !== userInfo.id);

            if (recipients.length > 0) {
                // Fetch uploader email for message
                const { data: uploader } = await supabase.auth.getUser();
                const uploaderEmail = uploader.user?.email || 'A user';

                await createNotifications(recipients.map(userId => ({
                    userId,
                    type: 'file_uploaded',
                    title: 'New File Uploaded',
                    message: `${uploaderEmail} uploaded '${validatedData.file_name}' to ${itemName}`,
                    link
                })));
            }
        } catch (notifError) {
            console.error('Error creating upload notifications:', notifError);
        }

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error('Error saving attachment metadata:', error);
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

// DELETE /api/attachments/[id] (We'll need a dynamic route for this)
