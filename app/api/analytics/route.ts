import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { withCache, cache } from "@/lib/cache";

// GET /api/analytics - Get analytics data for dashboard charts
export async function GET() {
    try {
        // Cache key for analytics (expensive query)
        const cacheKey = cache.key('analytics', 'dashboard');

        // Use cache with 5 minute TTL (analytics don't need real-time updates)
        const analyticsData = await withCache(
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

        // Fetch process statistics by status using COUNT queries
        const [
            { count: pendingProcesses },
            { count: inProgressProcesses },
            { count: completedProcesses }
        ] = await Promise.all([
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('status', 'in_progress'),
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('status', 'completed')
        ]);

        const taskStats = { // Keeping name 'taskStats' for frontend compatibility or rename if frontend updated
            pending: pendingProcesses || 0,
            in_progress: inProgressProcesses || 0,
            completed: completedProcesses || 0,
        };

        // Fetch job statistics by status using COUNT queries
        // Note: Database uses 'active', 'on_hold', 'completed', 'cancelled'
        const [
            { count: activeJobs },
            { count: completedJobs },
            { count: onHoldJobs },
            { count: cancelledJobs }
        ] = await Promise.all([
            supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'active'),
            supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
            supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'on_hold'),
            supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'cancelled')
        ]);

        const jobStats = {
            pending: 0,
            in_progress: activeJobs || 0,
            completed: completedJobs || 0,
            on_hold: onHoldJobs || 0,
            cancelled: cancelledJobs || 0,
        };

        // Fetch employee workload - use job_process_assignments
        const { data: assignments } = await supabase
            .from('job_process_assignments')
            .select(`
                contributor_id,
                status
            `)
            .limit(1000);

        // Get unique employee IDs
        const employeeIds = [...new Set(assignments?.map(a => a.contributor_id) || [])];

        // Fetch employee names
        const { data: employees } = await supabase
            .from('employees')
            .select('id, full_name')
            .in('id', employeeIds.slice(0, 10));

        const employeeMap = new Map(employees?.map(e => [e.id, e.full_name]) || []);

        // Group by employee
        const employeeWorkload: { [key: string]: { name: string; total: number; completed: number; pending: number } } = {};

        assignments?.forEach((assignment: any) => {
            const empId = assignment.contributor_id;
            if (!employeeMap.has(empId)) return;

            const empName = employeeMap.get(empId) || 'Unknown';
            const status = assignment.status;

            if (!employeeWorkload[empId]) {
                employeeWorkload[empId] = {
                    name: empName,
                    total: 0,
                    completed: 0,
                    pending: 0,
                };
            }

            employeeWorkload[empId].total++;
            if (status === 'completed') {
                employeeWorkload[empId].completed++;
            } else {
                employeeWorkload[empId].pending++;
            }
        });

        const employeeWorkloadArray = Object.values(employeeWorkload);

        // Fetch time tracking summary (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const { data: timeEntries } = await supabase
            .from('time_entries')
            .select('start_time, end_time, duration_minutes')
            .gte('start_time', sevenDaysAgo.toISOString())
            .not('end_time', 'is', null);

        // Group by day
        const timeByDay: { [key: string]: number } = {};
        const last7Days = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateKey = date.toISOString().split('T')[0];
            timeByDay[dateKey] = 0;
            last7Days.push({
                date: dateKey,
                day: date.toLocaleDateString('en-US', { weekday: 'short' }),
            });
        }

        timeEntries?.forEach((entry: any) => {
            const dateKey = entry.start_time.split('T')[0];
            if (timeByDay[dateKey] !== undefined) {
                const hours = entry.duration_minutes
                    ? entry.duration_minutes / 60
                    : (new Date(entry.end_time).getTime() - new Date(entry.start_time).getTime()) / (1000 * 60 * 60);
                timeByDay[dateKey] += hours;
            }
        });

        const timeTrackingData = last7Days.map(day => ({
            name: day.day,
            hours: Math.round(timeByDay[day.date] * 10) / 10,
        }));

        // Fetch process priority distribution
        // Note: job_processes might need a priority column if we want this, 
        // otherwise logic needs update. job_processes has 'priority'? 
        // Checked logic: `Update job_processes table (add status, priority...)` - YES.
        const [
            { count: lowPriority },
            { count: mediumPriority },
            { count: highPriority }
        ] = await Promise.all([
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('priority', 'low'),
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('priority', 'medium'),
            supabase.from('job_processes').select('*', { count: 'exact', head: true }).eq('priority', 'high')
        ]);

        const priorityStats = {
            low: lowPriority || 0,
            medium: mediumPriority || 0,
            high: highPriority || 0,
        };

                return {
                    taskStats, // Frontend expects this key, but values are now processes
                    jobStats,
                    employeeWorkload: employeeWorkloadArray,
                    timeTracking: timeTrackingData,
                    priorityStats,
                };
            },
            { ttl: 300 } // 5 minutes cache
        );

        return NextResponse.json({
            success: true,
            data: analyticsData,
            cached: true, // Indicate this is cached
        });
    } catch (error: any) {
        console.error("Error fetching analytics:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
