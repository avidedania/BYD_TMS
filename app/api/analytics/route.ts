import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// GET /api/analytics - Get analytics data for dashboard charts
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

        // Fetch task statistics by status using COUNT queries (much faster)
        const [
            { count: pendingTasks },
            { count: inProgressTasks },
            { count: completedTasks }
        ] = await Promise.all([
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('status', 'in_progress'),
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('status', 'completed')
        ]);

        const taskStats = {
            pending: pendingTasks || 0,
            in_progress: inProgressTasks || 0,
            completed: completedTasks || 0,
        };

        // Fetch job statistics by status using COUNT queries
        // Note: Database uses 'active', 'on_hold', 'completed', 'cancelled' (not 'pending' or 'in_progress')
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

        // Map database statuses to chart-friendly names
        const jobStats = {
            pending: 0, // Not used in database, but kept for chart compatibility
            in_progress: activeJobs || 0, // Map 'active' to 'in_progress' for chart
            completed: completedJobs || 0,
            on_hold: onHoldJobs || 0,
            cancelled: cancelledJobs || 0, // Additional status
        };

        // Fetch employee workload - optimized: only fetch what we need
        const { data: assignments } = await supabase
            .from('task_assignments')
            .select(`
                assigned_to,
                tasks:task_id (
                    status
                )
            `)
            .limit(1000); // Reasonable limit

        // Get unique employee IDs
        const employeeIds = [...new Set(assignments?.map(a => a.assigned_to) || [])];
        
        // Fetch employee names in one query
        const { data: employees } = await supabase
            .from('employees')
            .select('id, full_name')
            .in('id', employeeIds.slice(0, 10)); // Top 10 employees

        const employeeMap = new Map(employees?.map(e => [e.id, e.full_name]) || []);

        // Group by employee (only for employees we fetched)
        const employeeWorkload: { [key: string]: { name: string; total: number; completed: number; pending: number } } = {};

        assignments?.forEach((assignment: any) => {
            const empId = assignment.assigned_to;
            if (!employeeMap.has(empId)) return; // Skip if not in top employees

            const empName = employeeMap.get(empId) || 'Unknown';
            const taskStatus = assignment.tasks?.status;

            if (!employeeWorkload[empId]) {
                employeeWorkload[empId] = {
                    name: empName,
                    total: 0,
                    completed: 0,
                    pending: 0,
                };
            }

            employeeWorkload[empId].total++;
            if (taskStatus === 'completed') {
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
                // Use duration_minutes if available, otherwise calculate
                const hours = entry.duration_minutes 
                    ? entry.duration_minutes / 60 
                    : (new Date(entry.end_time).getTime() - new Date(entry.start_time).getTime()) / (1000 * 60 * 60);
                timeByDay[dateKey] += hours;
            }
        });

        const timeTrackingData = last7Days.map(day => ({
            name: day.day,
            hours: Math.round(timeByDay[day.date] * 10) / 10, // Round to 1 decimal
        }));

        // Fetch task priority distribution using COUNT queries
        const [
            { count: lowPriority },
            { count: mediumPriority },
            { count: highPriority }
        ] = await Promise.all([
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('priority', 'low'),
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('priority', 'medium'),
            supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('priority', 'high')
        ]);

        const priorityStats = {
            low: lowPriority || 0,
            medium: mediumPriority || 0,
            high: highPriority || 0,
        };

        return NextResponse.json({
            success: true,
            data: {
                taskStats,
                jobStats,
                employeeWorkload: employeeWorkloadArray,
                timeTracking: timeTrackingData,
                priorityStats,
            }
        });
    } catch (error: any) {
        console.error("Error fetching analytics:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
