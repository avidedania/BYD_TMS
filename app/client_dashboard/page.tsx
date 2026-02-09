"use client";

import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, CheckCircle, Clock, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function ClientDashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const [stats, setStats] = useState({
        myJobs: 0,
        activeJobs: 0,
        completedJobs: 0,
        totalHours: 0,
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && user) {
            fetchStats();
        }
    }, [user, authLoading]);

    const fetchStats = async () => {
        if (!user) return;

        try {
            // Fetch jobs
            const jobsRes = await fetch(`/api/jobs?client_id=${user.id}`);
            const jobsData = await jobsRes.json();

            // Fetch time by process
            const timeRes = await fetch(`/api/time-entries/by-process?client_id=${user.id}`);
            const timeData = await timeRes.json();

            if (jobsData.success) {
                const jobs = jobsData.data;
                setStats({
                    myJobs: jobs.length,
                    activeJobs: jobs.filter((j: any) => j.status === 'active').length,
                    completedJobs: jobs.filter((j: any) => j.status === 'completed').length,
                    totalHours: timeData.success
                        ? timeData.data.reduce((sum: number, group: any) =>
                            sum + parseFloat(group.total_hours), 0)
                        : 0,
                });
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex h-screen">
            <ClientSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">Client Dashboard</h1>
                            <p className="text-sm text-muted-foreground">Track your projects and progress</p>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className="p-6">
                    <div className="max-w-7xl mx-auto space-y-6">
                        {/* Stats Grid */}
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">My Jobs</CardTitle>
                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.myJobs}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Total jobs
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Active</CardTitle>
                                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.activeJobs}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        In progress
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Completed</CardTitle>
                                    <CheckCircle className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.completedJobs}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Finished jobs
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : Math.round(stats.totalHours)}h</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Time logged
                                    </p>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Quick Links */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Quick Actions</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <a
                                        href="/client_dashboard/jobs"
                                        className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                                    >
                                        <Briefcase className="h-8 w-8 text-primary" />
                                        <div>
                                            <p className="font-medium">View My Jobs</p>
                                            <p className="text-sm text-muted-foreground">See all your projects</p>
                                        </div>
                                    </a>
                                    <a
                                        href="/client_dashboard/time-reports"
                                        className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                                    >
                                        <Clock className="h-8 w-8 text-primary" />
                                        <div>
                                            <p className="font-medium">Time Reports</p>
                                            <p className="text-sm text-muted-foreground">View time by process</p>
                                        </div>
                                    </a>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </div>
    );
}
