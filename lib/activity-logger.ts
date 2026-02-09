import { createClient } from "@/lib/supabase/server";

export interface ActivityLogData {
    user_id: string;
    user_type: 'admin' | 'employee' | 'client';
    action: string;
    entity_type: string;
    entity_id?: string;
    entity_name?: string;
    description?: string;
    metadata?: Record<string, any>;
    ip_address?: string;
    user_agent?: string;
}

/**
 * Log an activity to the database
 */
export async function logActivity(data: ActivityLogData) {
    try {
        const supabase = await createClient();

        const { error } = await supabase
            .from('activity_logs')
            .insert({
                user_id: data.user_id,
                user_type: data.user_type,
                action: data.action,
                entity_type: data.entity_type,
                entity_id: data.entity_id,
                entity_name: data.entity_name,
                description: data.description,
                metadata: data.metadata,
                ip_address: data.ip_address,
                user_agent: data.user_agent,
            });

        if (error) {
            console.error('Error logging activity:', error);
        }
    } catch (error) {
        console.error('Error in logActivity:', error);
    }
}

/**
 * Get current user info for logging
 */
export async function getCurrentUserInfo(): Promise<{ id: string; type: 'admin' | 'employee' | 'client' } | null> {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) return null;

        // Use service role client to bypass RLS and avoid infinite recursion
        const { createClient: createServiceClient } = await import('@supabase/supabase-js');
        const serviceSupabase = createServiceClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        );

        // Check user type using service role (bypasses RLS)
        const { data: admin } = await serviceSupabase
            .from('admins')
            .select('id')
            .eq('id', user.id)
            .single();

        if (admin) return { id: user.id, type: 'admin' };

        const { data: employee } = await serviceSupabase
            .from('employees')
            .select('id')
            .eq('id', user.id)
            .single();

        if (employee) return { id: user.id, type: 'employee' };

        const { data: client } = await serviceSupabase
            .from('clients')
            .select('id')
            .eq('id', user.id)
            .single();

        if (client) return { id: user.id, type: 'client' };

        return null;
    } catch (error) {
        console.error('Error getting current user info:', error);
        return null;
    }
}

/**
 * Helper functions for common actions
 */
export const ActivityLogger = {
    // Task actions
    taskCreated: async (taskId: string, taskName: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'created',
            entity_type: 'task',
            entity_id: taskId,
            entity_name: taskName,
            description: `Created task: ${taskName}`,
        });
    },

    taskUpdated: async (taskId: string, taskName: string, userId: string, userType: 'admin' | 'employee' | 'client', changes?: Record<string, any>) => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'updated',
            entity_type: 'task',
            entity_id: taskId,
            entity_name: taskName,
            description: `Updated task: ${taskName}`,
            metadata: changes,
        });
    },

    taskDeleted: async (taskId: string, taskName: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'deleted',
            entity_type: 'task',
            entity_id: taskId,
            entity_name: taskName,
            description: `Deleted task: ${taskName}`,
        });
    },

    // Job actions
    jobCreated: async (jobId: string, jobName: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'created',
            entity_type: 'job',
            entity_id: jobId,
            entity_name: jobName,
            description: `Created job: ${jobName}`,
        });
    },

    jobUpdated: async (jobId: string, jobName: string, userId: string, userType: 'admin' | 'employee' | 'client', changes?: Record<string, any>) => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'updated',
            entity_type: 'job',
            entity_id: jobId,
            entity_name: jobName,
            description: `Updated job: ${jobName}`,
            metadata: changes,
        });
    },

    jobDeleted: async (jobId: string, jobName: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'deleted',
            entity_type: 'job',
            entity_id: jobId,
            entity_name: jobName,
            description: `Deleted job: ${jobName}`,
        });
    },

    // Comment actions
    commentAdded: async (commentId: string, entityType: string, entityId: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'commented',
            entity_type: entityType,
            entity_id: entityId,
            description: `Added a comment`,
        });
    },

    // File actions
    fileUploaded: async (fileName: string, entityType: string, entityId: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'uploaded',
            entity_type: 'file',
            entity_name: fileName,
            description: `Uploaded file: ${fileName}`,
            metadata: { parent_type: entityType, parent_id: entityId },
        });
    },

    // Time tracking actions
    timeEntryStarted: async (taskId: string, taskName: string, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'started_timer',
            entity_type: 'task',
            entity_id: taskId,
            entity_name: taskName,
            description: `Started timer for: ${taskName}`,
        });
    },

    timeEntryStopped: async (taskId: string, taskName: string, duration: number, userId: string, userType: 'admin' | 'employee' | 'client') => {
        await logActivity({
            user_id: userId,
            user_type: userType,
            action: 'stopped_timer',
            entity_type: 'task',
            entity_id: taskId,
            entity_name: taskName,
            description: `Stopped timer for: ${taskName}`,
            metadata: { duration_minutes: duration },
        });
    },
};
