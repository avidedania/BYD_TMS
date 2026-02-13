import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ActivityLogger, getCurrentUserInfo } from "@/lib/activity-logger";
import { createNotifications } from "@/lib/notifications";

// Schema for comment creation
const createCommentSchema = z.object({
    comment_text: z.string().min(1, "Comment text is required"),
    job_id: z.string().uuid().optional(),
    job_process_id: z.string().uuid().optional(),
});

// GET /api/comments - Get comments for a task or job
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);

        const job_id = searchParams.get("job_id");
        const job_process_id = searchParams.get("job_process_id");

        if (!job_id && !job_process_id) {
            return NextResponse.json(
                { success: false, error: "Either job_id or job_process_id is required" },
                { status: 400 }
            );
        }

        // Check if we have a Supabase session, otherwise use service role client
        const { data: { user } } = await supabase.auth.getUser();
        let dbClient = supabase;
        
        if (!user) {
            // Use service role client for custom auth
            const { createClient: createServiceClient } = require('@supabase/supabase-js');
            dbClient = createServiceClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!,
                {
                    auth: {
                        autoRefreshToken: false,
                        persistSession: false
                    }
                }
            );
        }

        let query = dbClient
            .from("comments")
            .select("*")
            .order("created_at", { ascending: true }); // Show oldest first for chronological thread

        if (job_id) {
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

        // Fetch current names for all users to ensure we show updated names
        if (data && data.length > 0) {
            const userIds = [...new Set(data.map((c: any) => c.user_id))];
            
            // Fetch current names from all user tables
            const [adminsRes, employeesRes, clientsRes] = await Promise.all([
                dbClient.from("admins").select("id, full_name").in("id", userIds),
                dbClient.from("employees").select("id, full_name").in("id", userIds),
                dbClient.from("clients").select("id, full_name").in("id", userIds)
            ]);

            // Create a map of user_id to current name
            const nameMap: Record<string, string> = {};
            
            if (adminsRes.data) {
                adminsRes.data.forEach((a: any) => { nameMap[a.id] = a.full_name; });
            }
            if (employeesRes.data) {
                employeesRes.data.forEach((e: any) => { nameMap[e.id] = e.full_name; });
            }
            if (clientsRes.data) {
                clientsRes.data.forEach((c: any) => { nameMap[c.id] = c.full_name; });
            }

            // Update each comment's user_name with the current name
            data.forEach((comment: any) => {
                if (nameMap[comment.user_id]) {
                    comment.user_name = nameMap[comment.user_id];
                }
            });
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

// POST /api/comments - Create a new comment
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const body = await request.json();

        // Validate request body
        const validatedData = createCommentSchema.parse(body);
        const { comment_text, job_id, job_process_id } = validatedData;

        // Ensure at least one of job_id or job_process_id is provided
        if (!job_id && !job_process_id) {
            return NextResponse.json(
                { success: false, error: "Either job_id or job_process_id is required" },
                { status: 400 }
            );
        }

        // Get current user - try Supabase Auth first, then fallback to header
        let userId: string | null = null;
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (user) {
            userId = user.id;
        } else {
            // Fallback: try to get user ID from header (for custom auth)
            const userIdHeader = request.headers.get("x-user-id");
            if (userIdHeader) {
                userId = userIdHeader;
            }
        }

        if (!userId) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Use service role client if we don't have a Supabase session (for custom auth)
        let dbClient = supabase;
        if (!user) {
            const { createClient: createServiceClient } = require('@supabase/supabase-js');
            dbClient = createServiceClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!,
                {
                    auth: {
                        autoRefreshToken: false,
                        persistSession: false
                    }
                }
            );
        }

        // Determine user type and name
        let userName = "Unknown User";
        let userType = 'client';

        const { data: admin } = await dbClient.from("admins").select("full_name").eq("id", userId).single();
        if (admin) {
            userName = admin.full_name;
            userType = 'admin';
        } else {
            const { data: employee } = await dbClient.from("employees").select("full_name").eq("id", userId).single();
            if (employee) {
                userName = employee.full_name;
                userType = 'employee';
            } else {
                const { data: client } = await dbClient.from("clients").select("full_name").eq("id", userId).single();
                if (client) {
                    userName = client.full_name;
                    userType = 'client';
                }
            }
        }

        // If job_process_id is provided, we need to get the job_id for the constraint
        // The comment_parent constraint requires either task_id OR job_id to be set
        let finalJobId = job_id || null;
        if (job_process_id && !finalJobId) {
            const { data: jobProcess, error: jpError } = await dbClient
                .from("job_processes")
                .select("job_id")
                .eq("id", job_process_id)
                .single();
            
            if (jpError || !jobProcess?.job_id) {
                return NextResponse.json(
                    { success: false, error: "Invalid job_process_id" },
                    { status: 400 }
                );
            }
            finalJobId = jobProcess.job_id;
        }

        // Ensure we have either job_id or task_id (required by constraint)
        if (!finalJobId && !job_id) {
            return NextResponse.json(
                { success: false, error: "Either job_id or job_process_id is required" },
                { status: 400 }
            );
        }

        // Create comment
        const { data, error } = await dbClient
            .from("comments")
            .insert({
                comment_text,
                job_id: finalJobId,
                job_process_id: job_process_id || null,
                user_id: userId,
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

            if (job_id) {
                const { data: job } = await dbClient.from("jobs").select("job_name, client_id").eq("id", job_id).single();
                itemName = job?.job_name || "a job";
                link = `/admin_dashboard/jobs?edit=${job_id}`;
                if (job?.client_id) recipients.push(job.client_id);
            } else if (job_process_id) {
                const { data: jp } = await dbClient.from("job_processes").select("job_id").eq("id", job_process_id).single();
                if (jp) {
                    const { data: job } = await dbClient.from("jobs").select("client_id").eq("id", jp.job_id).single();
                    if (job?.client_id) recipients.push(job.client_id);
                    // Also notify person assigned to this process
                    const { data: assignments } = await dbClient
                        .from("job_process_assignments")
                        .select("contributor_id")
                        .eq("job_process_id", job_process_id);
                    if (assignments) {
                        assignments.forEach(a => recipients.push(a.contributor_id));
                    }

                    itemName = "a process"; // Could fetch process name if needed
                    link = `/admin_dashboard/jobs?edit=${jp.job_id}`;
                }
            }

            recipients = [...new Set(recipients)].filter(id => id !== userId); // Dedupe and exclude self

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
        try {
            const userInfo = await getCurrentUserInfo();
            if (userInfo) {
                const entityType = job_id ? 'job' : 'job_process';
                const entityId = job_id || job_process_id || '';
                await ActivityLogger.commentAdded(
                    data.id,
                    entityType,
                    entityId,
                    userInfo.id,
                    userInfo.type
                );
            }
        } catch (logError) {
            // Activity logging is optional, don't fail the request if it fails
            console.error("Error logging activity:", logError);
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
