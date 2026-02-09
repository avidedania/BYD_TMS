import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET /api/jobs/search - Advanced job search with filters
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);

        const query = searchParams.get("q");
        const status = searchParams.get("status");
        const clientId = searchParams.get("client_id");
        const startDateFrom = searchParams.get("start_date_from");
        const startDateTo = searchParams.get("start_date_to");
        const endDateFrom = searchParams.get("end_date_from");
        const endDateTo = searchParams.get("end_date_to");
        const sortBy = searchParams.get("sort_by") || "created_at";
        const sortOrder = searchParams.get("sort_order") || "desc";
        const limit = parseInt(searchParams.get("limit") || "50");
        const offset = parseInt(searchParams.get("offset") || "0");

        let jobsQuery = supabase
            .from("jobs")
            .select(`
                *,
                clients(id, full_name, company_name)
            `, { count: 'exact' });

        // Text search
        if (query && query.trim().length > 0) {
            jobsQuery = jobsQuery.or(`job_name.ilike.%${query}%,description.ilike.%${query}%`);
        }

        // Status filter
        if (status) {
            jobsQuery = jobsQuery.eq("status", status);
        }

        // Client filter
        if (clientId) {
            jobsQuery = jobsQuery.eq("client_id", clientId);
        }

        // Start date range filter
        if (startDateFrom) {
            jobsQuery = jobsQuery.gte("start_date", startDateFrom);
        }
        if (startDateTo) {
            jobsQuery = jobsQuery.lte("start_date", startDateTo);
        }

        // End date range filter
        if (endDateFrom) {
            jobsQuery = jobsQuery.gte("end_date", endDateFrom);
        }
        if (endDateTo) {
            jobsQuery = jobsQuery.lte("end_date", endDateTo);
        }

        // Sorting
        const ascending = sortOrder === "asc";
        jobsQuery = jobsQuery.order(sortBy, { ascending });

        // Pagination
        jobsQuery = jobsQuery.range(offset, offset + limit - 1);

        const { data, error, count } = await jobsQuery;

        if (error) {
            console.error("Error searching jobs:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            data: data || [],
            total: count || 0,
            limit,
            offset,
            filters: {
                query,
                status,
                clientId,
                startDateFrom,
                startDateTo,
                endDateFrom,
                endDateTo
            }
        });
    } catch (error: any) {
        console.error("Error in GET /api/jobs/search:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
