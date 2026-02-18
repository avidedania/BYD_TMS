import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { withCache, cache } from "@/lib/cache";

// GET /api/dashboard/stats - Get dashboard statistics
export async function GET() {
    try {
        // Cache key for dashboard stats
        const cacheKey = cache.key('dashboard', 'stats');

        // Use cache with 2 minute TTL (stats update frequently)
        const stats = await withCache(
            cacheKey,
            async () => {
                // Use service role client to bypass RLS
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

                // Fetch all stats in parallel
                const [
                    { count: employeesCount },
                    { count: clientsCount },
                    { count: activeJobsCount },
                    { count: pendingProcessesCount }
                ] = await Promise.all([
                    // Total employees (all statuses)
                    supabase
                        .from('employees')
                        .select('*', { count: 'exact', head: true }),

                    // Total clients
                    supabase
                        .from('clients')
                        .select('*', { count: 'exact', head: true }),

                    // Active jobs (active status - matching your schema)
                    supabase
                        .from('jobs')
                        .select('*', { count: 'exact', head: true })
                        .eq('status', 'active'),

                    // Pending/In Progress processes
                    supabase
                        .from('job_process_assignments')
                        .select('*', { count: 'exact', head: true })
                        .in('status', ['pending', 'in_progress'])
                ]);

                return {
                    employees: employeesCount || 0,
                    clients: clientsCount || 0,
                    activeJobs: activeJobsCount || 0,
                    pendingProcesses: pendingProcessesCount || 0,
                };
            },
            { ttl: 120 } // 2 minutes cache
        );

        return NextResponse.json({
            success: true,
            data: stats,
            cached: true, // Indicate this is cached
        });
    } catch (error: any) {
        console.error("Error fetching dashboard stats:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
