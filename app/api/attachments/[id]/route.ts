import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { ActivityLogger, getCurrentUserInfo } from '@/lib/activity-logger';

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = createClient();

        // 1. Get attachment details to find storage path and parent info
        const { data: attachment, error: fetchError } = await supabase
            .from('attachments')
            .select('*')
            .eq('id', id)
            .single();

        if (fetchError || !attachment) {
            return NextResponse.json(
                { success: false, error: 'Attachment not found' },
                { status: 404 }
            );
        }

        // 2. Delete from Storage
        // Use service role if needed, or rely on RLS (user must be owner). 
        // Admin might want to delete anyone's file.
        // For now, let's try with standard client.
        const { error: storageError } = await supabase
            .storage
            .from('task-attachments')
            .remove([attachment.storage_path]);

        if (storageError) {
            console.error('Storage delete error:', storageError);
            // Proceed to delete from DB? or fail?
            // Often better to clean up DB even if storage fails slightly, or keep both.
            // Let's fail if storage fails to avoid orphans.
            throw storageError;
        }

        // 3. Delete from Database
        const { error: dbError } = await supabase
            .from('attachments')
            .delete()
            .eq('id', id);

        if (dbError) throw dbError;

        // 4. Log Activity
        const userInfo = await getCurrentUserInfo();
        if (userInfo) {
            await ActivityLogger.logActivity({
                user_id: userInfo.id,
                user_type: userInfo.type,
                action: 'deleted_file',
                entity_type: 'attachment',
                entity_id: id,
                entity_name: attachment.file_name,
                description: `Deleted file: ${attachment.file_name}`,
                metadata: {
                    task_id: attachment.task_id,
                    job_id: attachment.job_id
                }
            });
        }

        return NextResponse.json({ success: true, message: 'Attachment deleted' });

    } catch (error: any) {
        console.error('Error deleting attachment:', error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
