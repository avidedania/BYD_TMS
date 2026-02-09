import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET /api/tasks/search - Advanced task search with filters
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);

        const query = searchParams.get("q");
        const status = searchParams.get("status");
        const clientId = searchParams.get("client_id");
        const jobId = searchParams.get("job_id");
        const assignedTo = searchParams.get("assigned_to");
        const dueDateFrom = searchParams.get("due_date_from");
        const dueDateTo = searchParams.get("due_date_to");
        const sortBy = searchParams.get("sort_by") || "created_at";
        const sortOrder = searchParams.get("sort_order") || "desc";
        const limit = parseInt(searchParams.get("limit") || "50");
        const offset = parseInt(searchParams.get("offset") || "0");

        let tasksQuery = supabase
            .from("tasks")
            .select(`
                *,
                jobs(id, job_name, client_id, clients(id, full_name, company_name)),
                task_assignments(assigned_to, employees:assigned_to(id, full_name))
            `, { count: 'exact' });

        // Text search
        if (query && query.trim().length > 0) {
            tasksQuery = tasksQuery.or(`task_name.ilike.%${query}%,description.ilike.%${query}%`);
        }

        // Status filter
        if (status) {
            tasksQuery = tasksQuery.eq("status", status);
        }

        // Job filter
        if (jobId) {
            tasksQuery = tasksQuery.eq("job_id", jobId);
        }

        // Due date range filter
        if (dueDateFrom) {
            tasksQuery = tasksQuery.gte("due_date", dueDateFrom);
        }
        if (dueDateTo) {
            tasksQuery = tasksQuery.lte("due_date", dueDateTo);
        }

        // Sorting
        const ascending = sortOrder === "asc";
        tasksQuery = tasksQuery.order(sortBy, { ascending });

        // Pagination
        tasksQuery = tasksQuery.range(offset, offset + limit - 1);

        const { data, error, count } = await tasksQuery;

        if (error) {
            console.error("Error searching tasks:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        // Filter by client (through jobs) and assigned employee in post-processing
        let filteredData = data || [];

        if (clientId) {
            filteredData = filteredData.filter(task =>
                task.jobs?.client_id === clientId
            );
        }

        if (assignedTo) {
            filteredData = filteredData.filter(task =>
                task.task_assignments?.some((a: any) => a.assigned_to === assignedTo)
            );
        }

        return NextResponse.json({
            success: true,
            data: filteredData,
            total: count || 0,
            limit,
            offset,
            filters: {
                query,
                status,
                clientId,
                jobId,
                assignedTo,
                dueDateFrom,
                dueDateTo
            }
        });
    } catch (error: any) {
        console.error("Error in GET /api/tasks/search:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
