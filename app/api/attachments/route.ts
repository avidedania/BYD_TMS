import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityLogger, getCurrentUserInfo } from '@/lib/activity-logger';
import { createNotifications } from '@/lib/notifications';

// GET /api/attachments?job_id=... or ?job_process_id=...
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);
        const job_id = searchParams.get('job_id');
        const job_process_id = searchParams.get('job_process_id');

        if (!job_id && !job_process_id) {
            return NextResponse.json(
                { success: false, error: 'job_id or job_process_id is required' },
                { status: 400 }
            );
        }

        let query = supabase
            .from('attachments')
            .select('*')
            .order('created_at', { ascending: false });

        if (job_id) {
            query = query.eq('job_id', job_id);
        }
        
        if (job_process_id) {
            query = query.eq('job_process_id', job_process_id);
        }

        const { data, error } = await query;

        if (error) throw error;

        return NextResponse.json({ success: true, data: data || [] });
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

        const schema = z.object({
            job_id: z.string().uuid(),
            file_name: z.string().min(1),
            file_size: z.number().int().nonnegative(),
            file_type: z.string(),
            storage_path: z.string().min(1),
        });

        const validatedData = schema.parse(body);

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
            'job',
            validatedData.job_id,
            userInfo.id,
            userInfo.type
        );

        // Notify relevant users
        try {
            let recipients: string[] = [];
            let itemName = "";
            let link = "";

            const { data: job } = await supabase.from('jobs').select('job_name, client_id').eq('id', validatedData.job_id).single();
            itemName = job?.job_name || "a job";
            if (job?.client_id) recipients.push(job.client_id);
            link = `/admin_dashboard/jobs?edit=${validatedData.job_id}`;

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
