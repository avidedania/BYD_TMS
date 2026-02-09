import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET /api/search - Universal search across tasks, jobs, and clients
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);
        const query = searchParams.get("q");
        const type = searchParams.get("type"); // 'tasks', 'jobs', 'clients', or 'all'
        const limit = parseInt(searchParams.get("limit") || "20");

        if (!query || query.trim().length === 0) {
            return NextResponse.json(
                { success: false, error: "Search query is required" },
                { status: 400 }
            );
        }

        const searchQuery = query.trim();
        const results: any = {
            tasks: [],
            jobs: [],
            clients: [],
        };

        // Search tasks
        if (!type || type === 'all' || type === 'tasks') {
            const { data: tasks } = await supabase
                .from("tasks")
                .select(`
                    *,
                    clients(full_name, company_name),
                    jobs(job_name)
                `)
                .or(`task_name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
                .order("created_at", { ascending: false })
                .limit(limit);

            results.tasks = tasks || [];
        }

        // Search jobs
        if (!type || type === 'all' || type === 'jobs') {
            const { data: jobs } = await supabase
                .from("jobs")
                .select(`
                    *,
                    clients(full_name, company_name)
                `)
                .or(`job_name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
                .order("created_at", { ascending: false })
                .limit(limit);

            results.jobs = jobs || [];
        }

        // Search clients
        if (!type || type === 'all' || type === 'clients') {
            const { data: clients } = await supabase
                .from("clients")
                .select("*")
                .or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,company_name.ilike.%${searchQuery}%`)
                .order("created_at", { ascending: false })
                .limit(limit);

            results.clients = clients || [];
        }

        const totalResults = results.tasks.length + results.jobs.length + results.clients.length;

        return NextResponse.json({
            success: true,
            data: results,
            total: totalResults,
            query: searchQuery
        });
    } catch (error: any) {
        console.error("Error in GET /api/search:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
