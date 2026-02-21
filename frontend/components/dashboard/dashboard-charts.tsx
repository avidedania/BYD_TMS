"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    SimpleBarChart,
    SimplePieChart,
    SimpleLineChart,
    MultiBarChart,
    STATUS_COLORS,
    CHART_COLORS,
} from "@/components/charts/chart-components";
import { BarChart3, PieChart, TrendingUp, Clock } from "lucide-react";

interface AnalyticsData {
    taskStats: {
        pending: number;
        in_progress: number;
        completed: number;
    };
    jobStats: {
        pending: number;
        in_progress: number;
        completed: number;
        on_hold: number;
        cancelled?: number;
    };
    employeeWorkload: Array<{
        name: string;
        total: number;
        completed: number;
        pending: number;
    }>;
    timeTracking: Array<{
        name: string;
        hours: number;
    }>;
    priorityStats: {
        low: number;
        medium: number;
        high: number;
    };
}

export function DashboardCharts() {
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        try {
            const response = await fetch('/api/analytics');
            const result = await response.json();
            if (result.success) {
                setAnalytics(result.data);
            }
        } catch (error) {
            console.error('Error fetching analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                    <Card key={i}>
                        <CardHeader>
                            <div className="h-4 bg-muted animate-pulse rounded w-1/3" />
                        </CardHeader>
                        <CardContent>
                            <div className="h-[300px] bg-muted animate-pulse rounded" />
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    }

    if (!analytics) {
        return null;
    }

    // Transform task stats for pie chart
    const taskStatusData = [
        { name: "Pending", value: analytics.taskStats.pending, color: STATUS_COLORS.pending },
        { name: "In Progress", value: analytics.taskStats.in_progress, color: STATUS_COLORS.in_progress },
        { name: "Completed", value: analytics.taskStats.completed, color: STATUS_COLORS.completed },
    ].filter(item => item.value > 0);

    // Transform job stats for bar chart
    // Filter out zero values and show only statuses with data
    const cancelledCount = analytics.jobStats.cancelled ?? 0;
    const jobStatusData = [
        { name: "In Progress", value: analytics.jobStats.in_progress },
        { name: "Completed", value: analytics.jobStats.completed },
        { name: "On Hold", value: analytics.jobStats.on_hold },
        ...(cancelledCount > 0 ? [{ name: "Cancelled", value: cancelledCount }] : []),
    ].filter(item => item.value > 0); // Only show statuses with data

    // Transform priority stats for pie chart
    const priorityData = [
        { name: "Low", value: analytics.priorityStats.low, color: CHART_COLORS.success },
        { name: "Medium", value: analytics.priorityStats.medium, color: CHART_COLORS.warning },
        { name: "High", value: analytics.priorityStats.high, color: CHART_COLORS.danger },
    ].filter(item => item.value > 0);

    // Top 5 employees by workload
    const topEmployees = analytics.employeeWorkload
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    // Transform time tracking data for bar chart
    const timeTrackingData = analytics.timeTracking.map(item => ({
        name: item.name,
        value: item.hours
    }));

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
            {/* Task Status Distribution */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-base font-semibold">Task Status Distribution</CardTitle>
                            <CardDescription>Current task breakdown by status</CardDescription>
                        </div>
                        <PieChart className="h-4 w-4 text-muted-foreground" />
                    </div>
                </CardHeader>
                <CardContent>
                    {taskStatusData.length > 0 ? (
                        <SimplePieChart
                            data={taskStatusData}
                            innerRadius={60}
                            height={300}
                            showLegend={true}
                        />
                    ) : (
                        <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                            No task data available
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Job Status Overview */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-base font-semibold">Job Status Overview</CardTitle>
                            <CardDescription>Jobs by current status</CardDescription>
                        </div>
                        <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    </div>
                </CardHeader>
                <CardContent>
                    {jobStatusData.length > 0 ? (
                        <SimpleBarChart
                            data={jobStatusData}
                            dataKey="value"
                            xAxisKey="name"
                            color={CHART_COLORS.primary}
                            height={300}
                        />
                    ) : (
                        <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                            No job data available
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Employee Workload */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-base font-semibold">Employee Workload</CardTitle>
                            <CardDescription>Top 5 employees by task count</CardDescription>
                        </div>
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </div>
                </CardHeader>
                <CardContent>
                    {topEmployees.length > 0 ? (
                        <MultiBarChart
                            data={topEmployees}
                            bars={[
                                { dataKey: "completed", name: "Completed", color: CHART_COLORS.success },
                                { dataKey: "pending", name: "Pending", color: CHART_COLORS.warning },
                            ]}
                            xAxisKey="name"
                            height={300}
                        />
                    ) : (
                        <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                            No employee data available
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Time Tracking - Last 7 Days */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="text-base font-semibold">Time Tracking</CardTitle>
                            <CardDescription>Hours logged in the last 7 days</CardDescription>
                        </div>
                        <Clock className="h-4 w-4 text-muted-foreground" />
                    </div>
                </CardHeader>
                <CardContent>
                    <SimpleBarChart
                        data={timeTrackingData}
                        dataKey="value"
                        xAxisKey="name"
                        color={CHART_COLORS.info}
                        height={300}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
