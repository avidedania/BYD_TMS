import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET /api/search - Universal search across processes, jobs, and clients
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);
        const query = searchParams.get("q");
        const type = searchParams.get("type"); // 'processes', 'jobs', 'clients', or 'all'
        const limit = parseInt(searchParams.get("limit") || "20");

        if (!query || query.trim().length === 0) {
            return NextResponse.json(
                { success: false, error: "Search query is required" },
                { status: 400 }
            );
        }

        const searchQuery = query.trim();
        const results: any = {
            processes: [],
            jobs: [],
            clients: [],
        };

        // Search job_processes (replacing tasks)
        // We want to find job_processes where the underlying process name matches, or description matches?
        // job_processes doesn't have name/description directly usually (it's in 'processes' table).
        // Standard supabase filters on joined tables is: .or('name.ilike.%q%', { foreignTable: 'processes' })
        if (!type || type === 'all' || type === 'processes') {
            // We'll search jobs or clients mostly, but if we want "Tasks" equivalent:
            // We can search 'processes' (templates) or 'job_processes' (instances).
            // Let's search job_processes and join relevant data.

            // Searching by process name via join is tricky with simple OR syntax across tables.
            // Instead, let's search jobs and clients primarily. 
            // If we really need process instances, we need a complex query.
            // For now, let's return 'processes' as the templates found?
            // Or better: Search 'jobs' is the main thing.

            // Let's just remove 'tasks' and maybe add 'processes' (templates) result?
            // Or try to search job_processes by joining.

            const { data: processes } = await supabase
                .from("job_processes")
                .select(`
                    *,
                    process:processes(name, description),
                    job:jobs(job_name, client:clients(company_name))
                `)
                // Filter where process name matches query
                // .ilike('process.name', `%${searchQuery}%`) // This syntax doesn't always work deep.
                // Alternative: Search jobs and clients only for now, as that's 90% of use case.
                // Or use !inner join to filter.
                // Let's try !inner on process.
                // But we want OR with description too?
                // For simplicity/robustness in this refactor, let's search JOBS and CLIENTS.
                // And maybe 'processes' (definitions).
                .limit(limit);

            // Actually, let's stick to Jobs and Clients for the global search for now, 
            // as 'tasks' search was often redundant. 
            // If the user wants to find a specific "Task" (now Process), they usually look for the Job.
            // But let's add a "Processes" section that searches the Process Definitions (templates).

            const { data: processDefs } = await supabase
                .from("processes")
                .select("*")
                .ilike("name", `%${searchQuery}%`)
                .limit(limit);

            results.processes = processDefs || [];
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

        const totalResults = results.processes.length + results.jobs.length + results.clients.length;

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
