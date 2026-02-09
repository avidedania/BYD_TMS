import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

// GET /api/activity-logs - Get activity logs with filters
export async function GET(request: NextRequest) {
    try {
        // Use service role client to bypass RLS and avoid infinite recursion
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

        const { searchParams } = new URL(request.url);

        const userId = searchParams.get("user_id");
        const entityType = searchParams.get("entity_type");
        const entityId = searchParams.get("entity_id");
        const action = searchParams.get("action");
        const userType = searchParams.get("user_type");
        const limit = parseInt(searchParams.get("limit") || "50");
        const offset = parseInt(searchParams.get("offset") || "0");

        let logsQuery = supabase
            .from("activity_logs")
            .select("*", { count: 'exact' });

        // Apply filters
        if (userId) {
            logsQuery = logsQuery.eq("user_id", userId);
        }

        if (entityType) {
            logsQuery = logsQuery.eq("entity_type", entityType);
        }

        if (entityId) {
            logsQuery = logsQuery.eq("entity_id", entityId);
        }

        if (action) {
            logsQuery = logsQuery.eq("action", action);
        }

        if (userType) {
            logsQuery = logsQuery.eq("user_type", userType);
        }

        // Sort by most recent first
        logsQuery = logsQuery.order("created_at", { ascending: false });

        // Pagination
        logsQuery = logsQuery.range(offset, offset + limit - 1);

        const { data, error, count } = await logsQuery;

        if (error) {
            console.error("Error fetching activity logs:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        // Get user names for each log entry using service role
        const logsWithUserNames = await Promise.all(
            (data || []).map(async (log: any) => {
                let userName = "Unknown User";

                if (log.user_type === 'admin') {
                    const { data: admin } = await supabase
                        .from('admins')
                        .select('full_name')
                        .eq('id', log.user_id)
                        .single();
                    userName = admin?.full_name || userName;
                } else if (log.user_type === 'employee') {
                    const { data: employee } = await supabase
                        .from('employees')
                        .select('full_name')
                        .eq('id', log.user_id)
                        .single();
                    userName = employee?.full_name || userName;
                } else if (log.user_type === 'client') {
                    const { data: client } = await supabase
                        .from('clients')
                        .select('full_name')
                        .eq('id', log.user_id)
                        .single();
                    userName = client?.full_name || userName;
                }

                return {
                    ...log,
                    user_name: userName,
                };
            })
        );

        return NextResponse.json({
            success: true,
            data: logsWithUserNames,
            total: count || 0,
            limit,
            offset,
        });
    } catch (error: any) {
        console.error("Error in GET /api/activity-logs:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
