import { createClient } from '@supabase/supabase-js';

export type NotificationType = 'task_assigned' | 'comment_added' | 'status_change' | 'file_uploaded';

export interface NotificationData {
    userId: string;
    type: string; // Using string to be flexible but bounded by check constraint in DB
    title: string;
    message: string;
    link?: string;
    relatedId?: string; // We might not store this in DB if column varies, but keeping in interface for flexibility
}

// Helper to create a single notification
export async function createNotification(notification: NotificationData) {
    try {
        // Use service role key for admin privileges if needed, but client works if policies allow
        // Since this is likely called from server actions/routes where we have env vars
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

        const { error } = await supabase.from('notifications').insert({
            user_id: notification.userId,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            link: notification.link,
            read: false,
            // related_id: notification.relatedId // Removing this as column might not exist or be needed
        });

        if (error) {
            console.error('Error creating notification:', error);
        }
    } catch (error) {
        console.error('Exception creating notification:', error);
    }
}

// Helper to create multiple notifications
export async function createNotifications(notifications: NotificationData[]) {
    try {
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

        const records = notifications.map(n => ({
            user_id: n.userId,
            type: n.type,
            title: n.title,
            message: n.message,
            link: n.link,
            read: false
        }));

        const { error } = await supabase.from('notifications').insert(records);

        if (error) {
            console.error('Error creating notifications:', error);
        }
    } catch (error) {
        console.error('Exception creating notifications:', error);
    }
}
