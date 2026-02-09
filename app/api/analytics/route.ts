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

        // Fetch task statistics by status
        const { data: tasks } = await supabase
            .from('tasks')
            .select('status');

        const taskStats = {
            pending: tasks?.filter(t => t.status === 'pending').length || 0,
            in_progress: tasks?.filter(t => t.status === 'in_progress').length || 0,
            completed: tasks?.filter(t => t.status === 'completed').length || 0,
        };

        // Fetch job statistics by status
        const { data: jobs } = await supabase
            .from('jobs')
            .select('status');

        const jobStats = {
            pending: jobs?.filter(j => j.status === 'pending').length || 0,
            in_progress: jobs?.filter(j => j.status === 'in_progress').length || 0,
            completed: jobs?.filter(j => j.status === 'completed').length || 0,
            on_hold: jobs?.filter(j => j.status === 'on_hold').length || 0,
        };

        // Fetch employee workload (tasks assigned to each employee)
        const { data: assignments } = await supabase
            .from('task_assignments')
            .select(`
                employee_id,
                employees:employee_id (
                    full_name
                ),
                tasks:task_id (
                    status
                )
            `);

        // Group by employee
        const employeeWorkload: { [key: string]: { name: string; total: number; completed: number; pending: number } } = {};

        assignments?.forEach((assignment: any) => {
            const empId = assignment.employee_id;
            const empName = assignment.employees?.full_name || 'Unknown';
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
            .select('started_at, ended_at')
            .gte('started_at', sevenDaysAgo.toISOString())
            .not('ended_at', 'is', null);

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
            const dateKey = entry.started_at.split('T')[0];
            if (timeByDay[dateKey] !== undefined) {
                const started = new Date(entry.started_at);
                const ended = new Date(entry.ended_at);
                const hours = (ended.getTime() - started.getTime()) / (1000 * 60 * 60);
                timeByDay[dateKey] += hours;
            }
        });

        const timeTrackingData = last7Days.map(day => ({
            name: day.day,
            hours: Math.round(timeByDay[day.date] * 10) / 10, // Round to 1 decimal
        }));

        // Fetch task priority distribution
        const { data: allTasks } = await supabase
            .from('tasks')
            .select('priority');

        const priorityStats = {
            low: allTasks?.filter(t => t.priority === 'low').length || 0,
            medium: allTasks?.filter(t => t.priority === 'medium').length || 0,
            high: allTasks?.filter(t => t.priority === 'high').length || 0,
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
