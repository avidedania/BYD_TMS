import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// GET /api/dashboard/stats - Get dashboard statistics
export async function GET() {
    try {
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
            { count: pendingTasksCount }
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

            // Pending tasks
            supabase
                .from('tasks')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending')
        ]);

        return NextResponse.json({
            success: true,
            data: {
                employees: employeesCount || 0,
                clients: clientsCount || 0,
                activeJobs: activeJobsCount || 0,
                pendingTasks: pendingTasksCount || 0,
            }
        });
    } catch (error: any) {
        console.error("Error fetching dashboard stats:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
