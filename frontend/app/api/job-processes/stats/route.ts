import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";

/**
 * GET /api/job-processes/stats?client_id=...
 * Returns process counts by status for the client's jobs. Lightweight for dashboard pie chart.
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const client_id = searchParams.get("client_id");
        if (!client_id) {
            return NextResponse.json(
                { success: false, error: "client_id is required" },
                { status: 400 }
            );
        }

        const supabase = createServiceRoleClient();

        const { data: jobIds, error: jobsError } = await supabase
            .from("jobs")
            .select("id")
            .eq("client_id", client_id);

        if (jobsError || !jobIds?.length) {
            return NextResponse.json({
                success: true,
                data: { completed: 0, in_progress: 0, pending: 0, total: 0 },
            });
        }

        const ids = jobIds.map((j: { id: string }) => j.id);
        const { data: rows, error } = await supabase
            .from("job_processes")
            .select("status")
            .in("job_id", ids);

        if (error) {
            console.error("Error fetching job_processes stats:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        let completed = 0;
        let in_progress = 0;
        let pending = 0;
        for (const r of rows || []) {
            const s = (r.status || "").toLowerCase();
            if (s === "completed" || s === "approved") completed += 1;
            else if (s === "pending") pending += 1;
            else in_progress += 1; // in_progress, submitted_to_admin, submitted_to_client, revision_requested, etc.
        }

        return NextResponse.json({
            success: true,
            data: {
                completed,
                in_progress,
                pending,
                total: (rows || []).length,
            },
        });
    } catch (e: any) {
        console.error("job-processes/stats:", e);
        return NextResponse.json(
            { success: false, error: e?.message || "Server error" },
            { status: 500 }
        );
    }
}
