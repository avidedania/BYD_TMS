import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ActivityLogger, getCurrentUserInfo } from "@/lib/activity-logger";
import { createNotifications } from "@/lib/notifications";

// Schema for comment creation
const createCommentSchema = z.object({
    comment_text: z.string().min(1, "Comment text is required"),
    task_id: z.string().uuid().optional(),
    job_id: z.string().uuid().optional(),
    job_process_id: z.string().uuid().optional(),
});

// GET /api/comments - Get comments for a task or job
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);

        const task_id = searchParams.get("task_id");
        const job_id = searchParams.get("job_id");
        const job_process_id = searchParams.get("job_process_id");

        if (!task_id && !job_id && !job_process_id) {
            return NextResponse.json(
                { success: false, error: "Either task_id, job_id, or job_process_id is required" },
                { status: 400 }
            );
        }

        // Note: job_process_id is stored but comments table doesn't have this column
        // Comments are linked to tasks or jobs, not directly to job_processes

        // Comments table stores user_name and user_type directly, no need for join
        let query = supabase
            .from("comments")
            .select("*")
            .order("created_at", { ascending: false });

        if (task_id) {
            query = query.eq("task_id", task_id);
        } else if (job_id) {
            query = query.eq("job_id", job_id);
        } else if (job_process_id) {
            query = query.eq("job_process_id", job_process_id);
        }

        const { data, error } = await query;

        if (error) {
            console.error("Error fetching comments:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error("Error in GET /api/comments:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// Helper functions removed - using lib/notifications and inline logic

// POST /api/comments - Create a new comment
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const body = await request.json();

        // Validate request body
        const validatedData = createCommentSchema.parse(body);
        const { comment_text, task_id, job_id, job_process_id } = validatedData;

        // Ensure at least one of task_id, job_id, or job_process_id is provided
        if (!task_id && !job_id && !job_process_id) {
            return NextResponse.json(
                { success: false, error: "Either task_id, job_id, or job_process_id is required" },
                { status: 400 }
            );
        }

        // Note: Comments table stores user_name and user_type directly (not as FK)
        // So we don't need to join with users table

        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Determine user type and name
        let userName = "Unknown User";
        let userType = 'client';
        
        const { data: admin } = await supabase.from("admins").select("full_name").eq("id", user.id).single();
        if (admin) {
            userName = admin.full_name;
            userType = 'admin';
        } else {
            const { data: employee } = await supabase.from("employees").select("full_name").eq("id", user.id).single();
            if (employee) {
                userName = employee.full_name;
                userType = 'employee';
            } else {
                const { data: client } = await supabase.from("clients").select("full_name").eq("id", user.id).single();
                if (client) {
                    userName = client.full_name;
                    userType = 'client';
                }
            }
        }

        // Create comment
        const { data, error } = await supabase
            .from("comments")
            .insert({
                comment_text,
                task_id: task_id || null,
                job_id: job_id || null,
                job_process_id: job_process_id || null,
                user_id: user.id,
                user_type: userType,
                user_name: userName,
            })
            .select()
            .single();

        if (error) {
            console.error("Error creating comment:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        // Create notifications for relevant users
        try {
            let recipients: string[] = [];
            let itemName = "";
            let link = "";

            if (task_id) {
                const { data: assignments } = await supabase
                    .from("task_assignments")
                    .select("assigned_to")
                    .eq("task_id", task_id);

                if (assignments) {
                    recipients = assignments.map(a => a.assigned_to);
                }

                const { data: task } = await supabase.from("tasks").select("task_name").eq("id", task_id).single();
                itemName = task?.task_name || "a task";
                link = `/admin_dashboard/tasks?edit=${task_id}`; // Adjust link based on user role if needed
            } else if (job_id) {
                const { data: job } = await supabase.from("jobs").select("job_name, client_id").eq("id", job_id).single();
                itemName = job?.job_name || "a job";
                link = `/admin_dashboard/jobs?edit=${job_id}`;
                if (job?.client_id) recipients.push(job.client_id);
            } else if (job_process_id) {
                const { data: jp } = await supabase.from("job_processes").select("job_id, processes(name)").eq("id", job_process_id).single();
                if (jp) {
                    const { data: job } = await supabase.from("jobs").select("client_id").eq("id", jp.job_id).single();
                    if (job?.client_id) recipients.push(job.client_id);
                    itemName = (jp.processes as any)?.name || "a process";
                    link = `/admin_dashboard/jobs?edit=${jp.job_id}`;
                }
            }

            recipients = [...new Set(recipients)].filter(id => id !== user.id); // Dedupe and exclude self

            if (recipients.length > 0) {
                await createNotifications(recipients.map(recipientId => ({
                    userId: recipientId,
                    type: 'comment_added',
                    title: `New comment on ${itemName}`,
                    message: `${userName} commented: "${comment_text.substring(0, 50)}${comment_text.length > 50 ? '...' : ''}"`,
                    link
                })));
            }
        } catch (notifError) {
            console.error("Error creating notifications:", notifError);
        }

        // Log activity
        const userInfo = await getCurrentUserInfo();
        if (userInfo) {
            const entityType = task_id ? 'task' : job_id ? 'job' : 'job_process';
            const entityId = task_id || job_id || job_process_id || '';
            await ActivityLogger.commentAdded(
                data.id,
                entityType,
                entityId,
                userInfo.id,
                userInfo.type
            );
        }

        return NextResponse.json({ success: true, data }, { status: 201 });
    } catch (error: any) {
        console.error("Error in POST /api/comments:", error);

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
