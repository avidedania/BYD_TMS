import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { requireAdminOrAssignWork } from "@/lib/auth/require-admin";
import { recordApiMetric } from "@/lib/metrics";

// GET /api/activity-logs - Get activity logs with filters
export async function GET(request: NextRequest) {
    const startedAt = Date.now();
    try {
        const authCheck = await requireAdminOrAssignWork();
        if (!authCheck.ok) {
            return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status });
        }

        const supabase = createServiceRoleClient();

        const { searchParams } = new URL(request.url);

        const userId = searchParams.get("user_id");
        const entityType = searchParams.get("entity_type");
        const entityId = searchParams.get("entity_id");
        const action = searchParams.get("action");
        const userType = searchParams.get("user_type");
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
        const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10));

        let logsQuery = supabase
            .from("activity_logs")
            .select("id, user_id, user_type, action, entity_type, entity_id, created_at", { count: 'exact' });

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

        const logs = data || [];
        const adminIds = Array.from(new Set(logs.filter((l: any) => l.user_type === 'admin').map((l: any) => l.user_id)));
        const employeeIds = Array.from(new Set(logs.filter((l: any) => l.user_type === 'employee').map((l: any) => l.user_id)));
        const clientIds = Array.from(new Set(logs.filter((l: any) => l.user_type === 'client').map((l: any) => l.user_id)));

        const [{ data: admins }, { data: employees }, { data: clients }] = await Promise.all([
            adminIds.length > 0 ? supabase.from('admins').select('id, full_name').in('id', adminIds) : Promise.resolve({ data: [] as any[] }),
            employeeIds.length > 0 ? supabase.from('employees').select('id, full_name').in('id', employeeIds) : Promise.resolve({ data: [] as any[] }),
            clientIds.length > 0 ? supabase.from('clients').select('id, full_name').in('id', clientIds) : Promise.resolve({ data: [] as any[] }),
        ]);

        const names = new Map<string, string>();
        (admins || []).forEach((a: any) => names.set(a.id, a.full_name));
        (employees || []).forEach((e: any) => names.set(e.id, e.full_name));
        (clients || []).forEach((c: any) => names.set(c.id, c.full_name));

        const logsWithUserNames = logs.map((log: any) => ({
            ...log,
            user_name: names.get(log.user_id) || "Unknown User",
        }));

        const responseBody = {
            success: true,
            data: logsWithUserNames,
            total: count || 0,
            limit,
            offset,
        };
        await recordApiMetric({
            endpoint: '/api/activity-logs',
            method: 'GET',
            status_code: 200,
            duration_ms: Date.now() - startedAt,
            row_count: logsWithUserNames.length,
            payload_bytes: JSON.stringify(responseBody).length,
        });
        return NextResponse.json(responseBody);
    } catch (error: any) {
        console.error("Error in GET /api/activity-logs:", error);
        await recordApiMetric({
            endpoint: '/api/activity-logs',
            method: 'GET',
            status_code: 500,
            duration_ms: Date.now() - startedAt,
            error: error?.message,
        });
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
