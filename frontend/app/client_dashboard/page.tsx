"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
    Briefcase,
    CheckCircle,
    Clock,
    TrendingUp,
    Calendar,
    ArrowRight,
    BarChart3,
    PieChart as PieChartIcon,
    FileText,
} from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useJobsRealtime, useJobProcessesRealtime } from "@/hooks/use-realtime-subscription";
import { SimplePieChart, SimpleBarChart, CHART_COLORS } from "@/components/charts/chart-components";
import { cn } from "@/lib/utils";

interface Job {
    id: string;
    job_name: string;
    job_number?: string;
    status: string;
    start_date?: string;
    end_date?: string;
    description?: string;
    priority?: string;
}

interface TimeByProcess {
    process_name: string;
    total_hours: string;
    total_minutes: number;
    jobs: string[];
}

export default function ClientDashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const [stats, setStats] = useState({
        totalJobs: 0,
        activeJobs: 0,
        completedJobs: 0,
        otherJobs: 0,
        totalHours: 0,
    });
    const [processStats, setProcessStats] = useState({
        completed: 0,
        in_progress: 0,
        pending: 0,
        total: 0,
    });
    const [jobs, setJobs] = useState<Job[]>([]);
    const [timeByProcess, setTimeByProcess] = useState<TimeByProcess[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && user) {
            fetchData();
        }
    }, [user, authLoading]);

    const fetchData = useCallback(async () => {
        if (!user) return;

        try {
            const [jobsRes, timeRes, processStatsRes] = await Promise.all([
                fetch(`/api/jobs?client_id=${user.id}`),
                fetch(`/api/time-entries/by-process?client_id=${user.id}`),
                fetch(`/api/job-processes/stats?client_id=${user.id}`),
            ]);

            const jobsData = await jobsRes.json();
            const timeData = await timeRes.json();
            const processStatsData = await processStatsRes.json().catch(() => ({ success: false, data: null }));

            const jobsList: Job[] = jobsData.success ? jobsData.data || [] : [];
            const timeGroups: TimeByProcess[] = timeData.success ? timeData.data || [] : [];
            const ps = processStatsData.success && processStatsData.data
                ? processStatsData.data
                : { completed: 0, in_progress: 0, pending: 0, total: 0 };

            setJobs(jobsList);
            setTimeByProcess(timeGroups);
            setProcessStats(ps);

            const active = jobsList.filter((j: Job) => j.status === "active").length;
            const completed = jobsList.filter((j: Job) => j.status === "completed").length;
            const other = jobsList.length - active - completed;
            const totalHours = timeGroups.reduce(
                (sum, g) => sum + parseFloat(g.total_hours || "0"),
                0
            );

            setStats({
                totalJobs: jobsList.length,
                activeJobs: active,
                completedJobs: completed,
                otherJobs: other,
                totalHours,
            });
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useJobsRealtime(fetchData, !!user);
    useJobProcessesRealtime(fetchData, !!user);

    const getStatusColor = (status: string) => {
        switch (status) {
            case "completed":
                return "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800";
            case "active":
                return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800";
            case "on_hold":
                return "bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-800";
            case "cancelled":
                return "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800";
            default:
                return "bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-800/50 dark:text-gray-400 dark:border-gray-700";
        }
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return "Not set";
        return new Date(dateString).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    // Pie chart: process status (completed, in progress, pending)
    const statusChartData = [
        { name: "Completed", value: processStats.completed, color: CHART_COLORS.success },
        { name: "In progress", value: processStats.in_progress, color: CHART_COLORS.primary },
        { name: "Pending", value: processStats.pending, color: CHART_COLORS.warning },
    ].filter((d) => d.value > 0);

    // Bar chart: top processes by hours
    const timeChartData = timeByProcess.slice(0, 6).map((p) => ({
        name: p.process_name.length > 18 ? p.process_name.slice(0, 18) + "…" : p.process_name,
        value: parseFloat(p.total_hours || "0"),
        fullName: p.process_name,
    }));

    const firstName = user?.full_name?.split(" ")[0] || "";

    return (
        <div className="flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto bg-muted/20">
                <div className="max-w-6xl mx-auto px-4 py-6 space-y-8">
                    {/* Welcome – clear and human */}
                    <section>
                        <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                            {firstName ? `Hi ${firstName}, here’s your work at a glance` : "Here’s your work at a glance"}
                        </h1>
                        <p className="text-muted-foreground mt-1">
                            See how your projects are doing and where time is being spent.
                        </p>
                    </section>

                    {/* Big numbers – plain language, scannable */}
                    <section>
                        <h2 className="sr-only">Your key numbers</h2>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <Link href="/client_dashboard/jobs" className="group">
                                <Card className="p-5 border-2 shadow-sm hover:shadow-md hover:border-primary/40 transition-all h-full">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-3xl font-bold text-foreground">
                                                {loading ? "…" : stats.totalJobs}
                                            </p>
                                            <p className="text-sm font-medium text-muted-foreground mt-1">
                                                Your projects
                                            </p>
                                        </div>
                                        <Briefcase className="h-8 w-8 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                                        View all <ArrowRight className="h-3 w-3" />
                                    </p>
                                </Card>
                            </Link>

                            <Link href="/client_dashboard/jobs" className="group">
                                <Card className="p-5 border-2 border-blue-200 dark:border-blue-800 shadow-sm hover:shadow-md hover:border-blue-400 transition-all h-full">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                                                {loading ? "…" : stats.activeJobs}
                                            </p>
                                            <p className="text-sm font-medium text-muted-foreground mt-1">
                                                In progress
                                            </p>
                                        </div>
                                        <TrendingUp className="h-8 w-8 text-blue-500 shrink-0" />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                                        See projects <ArrowRight className="h-3 w-3" />
                                    </p>
                                </Card>
                            </Link>

                            <Link href="/client_dashboard/jobs" className="group">
                                <Card className="p-5 border-2 border-green-200 dark:border-green-800 shadow-sm hover:shadow-md hover:border-green-400 transition-all h-full">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                                                {loading ? "…" : stats.completedJobs}
                                            </p>
                                            <p className="text-sm font-medium text-muted-foreground mt-1">
                                                Completed
                                            </p>
                                        </div>
                                        <CheckCircle className="h-8 w-8 text-green-500 shrink-0" />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                                        View list <ArrowRight className="h-3 w-3" />
                                    </p>
                                </Card>
                            </Link>

                            <Link href="/client_dashboard/time-reports" className="group">
                                <Card className="p-5 border-2 border-amber-200 dark:border-amber-800 shadow-sm hover:shadow-md hover:border-amber-400 transition-all h-full">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">
                                                {loading ? "…" : stats.totalHours.toFixed(1)}h
                                            </p>
                                            <p className="text-sm font-medium text-muted-foreground mt-1">
                                                Time logged
                                            </p>
                                        </div>
                                        <Clock className="h-8 w-8 text-amber-500 shrink-0" />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                                        See breakdown <ArrowRight className="h-3 w-3" />
                                    </p>
                                </Card>
                            </Link>
                        </div>
                    </section>

                    {/* Visual: Where your projects stand + Where time went */}
                    <section className="grid lg:grid-cols-2 gap-6">
                        <Card className="border-2 overflow-hidden">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <PieChartIcon className="h-5 w-5 text-primary" />
                                    Processes by status
                                </CardTitle>
                                <CardDescription>
                                    {processStats.total} process{processStats.total !== 1 ? "es" : ""} — completed, in progress, pending
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="h-[240px] flex items-center justify-center text-muted-foreground">
                                        Loading…
                                    </div>
                                ) : statusChartData.length === 0 ? (
                                    <div className="h-[240px] flex flex-col items-center justify-center text-muted-foreground">
                                        <PieChartIcon className="h-12 w-12 opacity-40 mb-2" />
                                        <p className="text-sm">No process data yet</p>
                                    </div>
                                ) : (
                                    <SimplePieChart
                                        data={statusChartData}
                                        innerRadius={60}
                                        height={260}
                                        showLegend={true}
                                    />
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-2 overflow-hidden">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <BarChart3 className="h-5 w-5 text-primary" />
                                    Where time was spent
                                </CardTitle>
                                <CardDescription>
                                    Hours by work type (top 6)
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="h-[240px] flex items-center justify-center text-muted-foreground">
                                        Loading…
                                    </div>
                                ) : timeChartData.length === 0 ? (
                                    <div className="h-[240px] flex flex-col items-center justify-center text-muted-foreground">
                                        <BarChart3 className="h-12 w-12 opacity-40 mb-2" />
                                        <p className="text-sm">No time logged yet</p>
                                    </div>
                                ) : (
                                    <SimpleBarChart
                                        data={timeChartData}
                                        dataKey="value"
                                        xAxisKey="name"
                                        color={CHART_COLORS.primary}
                                        height={260}
                                    />
                                )}
                            </CardContent>
                        </Card>
                    </section>

                    {/* Quick actions – two clear next steps */}
                    <section>
                        <h2 className="text-lg font-semibold mb-3">Quick actions</h2>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <Link href="/client_dashboard/jobs">
                                <Card className="border-2 p-4 hover:border-primary/50 hover:shadow-md transition-all group">
                                    <div className="flex items-center gap-4">
                                        <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                                            <FileText className="h-6 w-6 text-primary" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-foreground">View all projects</p>
                                            <p className="text-sm text-muted-foreground">
                                                See the full list and status of every project
                                            </p>
                                        </div>
                                        <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary shrink-0" />
                                    </div>
                                </Card>
                            </Link>
                            <Link href="/client_dashboard/time-reports">
                                <Card className="border-2 p-4 hover:border-primary/50 hover:shadow-md transition-all group">
                                    <div className="flex items-center gap-4">
                                        <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                                            <Clock className="h-6 w-6 text-primary" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-foreground">Time reports</p>
                                            <p className="text-sm text-muted-foreground">
                                                Hours and breakdown by work type
                                            </p>
                                        </div>
                                        <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary shrink-0" />
                                    </div>
                                </Card>
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
