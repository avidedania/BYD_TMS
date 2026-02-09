"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Briefcase, CheckSquare, Clock } from "lucide-react";
import { ActivityLogItem } from "@/components/activity/ActivityLogItem";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";

import { DashboardHeader } from "@/components/layout/DashboardHeader";

export default function AdminDashboardPage() {
    const [recentLogs, setRecentLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        employees: 0,
        clients: 0,
        activeJobs: 0,
        pendingTasks: 0,
    });

    useEffect(() => {
        fetchRecentActivity();
        fetchStats();
    }, []);

    // ... (fetchStats and fetchRecentActivity functions remain unchanged)

    const fetchStats = async () => {
        try {
            const response = await fetch('/api/dashboard/stats');
            const data = await response.json();

            if (data.success) {
                setStats(data.data);
            } else {
                console.error('Error fetching stats:', data.error);
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const fetchRecentActivity = async () => {
        try {
            console.log('Fetching recent activity...');
            const response = await fetch('/api/activity-logs?limit=5');
            console.log('Response status:', response.status);
            const data = await response.json();
            console.log('Activity logs data:', data);
            if (data.success) {
                console.log('Setting recent logs:', data.data);
                setRecentLogs(data.data);
            } else {
                console.error('API returned error:', data.error);
            }
        } catch (error) {
            console.error('Error fetching recent activity:', error);
        } finally {
            setLoading(false);
        }
    };

    const statsCards = [
        {
            title: "Total Employees",
            value: stats.employees.toString(),
            icon: Users,
            description: "Active employees",
        },
        {
            title: "Total Clients",
            value: stats.clients.toString(),
            icon: Briefcase,
            description: "Active clients",
        },
        {
            title: "Active Jobs",
            value: stats.activeJobs.toString(),
            icon: Briefcase,
            description: "In progress",
        },
        {
            title: "Pending Tasks",
            value: stats.pendingTasks.toString(),
            icon: CheckSquare,
            description: "To be completed",
        },
    ];

    return (
        <div className="space-y-6">
            <DashboardHeader
                title="Admin Dashboard"
                description="Welcome to the admin dashboard"
            />

            {/* Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {statsCards.map((stat) => (
                    <Card key={stat.title}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                            <stat.icon className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stat.value}</div>
                            <p className="text-xs text-muted-foreground">{stat.description}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Quick Actions */}
            <Card>
                <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                    <CardDescription>Common tasks and shortcuts</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <a
                            href="/admin_dashboard/employees"
                            className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                        >
                            <Users className="h-5 w-5 text-blue-600" />
                            <div>
                                <p className="font-medium">Manage Employees</p>
                                <p className="text-sm text-muted-foreground">Add or edit employees</p>
                            </div>
                        </a>
                        <a
                            href="/admin_dashboard/clients"
                            className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                        >
                            <Briefcase className="h-5 w-5 text-green-600" />
                            <div>
                                <p className="font-medium">Manage Clients</p>
                                <p className="text-sm text-muted-foreground">Add or edit clients</p>
                            </div>
                        </a>
                        <a
                            href="/admin_dashboard/jobs"
                            className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                        >
                            <Briefcase className="h-5 w-5 text-purple-600" />
                            <div>
                                <p className="font-medium">Create Job</p>
                                <p className="text-sm text-muted-foreground">Start a new job</p>
                            </div>
                        </a>
                    </div>
                </CardContent>
            </Card>

            {/* Analytics Charts */}
            <div>
                <h2 className="text-2xl font-bold mb-4">Analytics</h2>
                <DashboardCharts />
            </div>

            {/* Recent Activity */}
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Recent Activity</CardTitle>
                        <CardDescription>Latest updates and changes</CardDescription>
                    </div>
                    <Link href="/admin_dashboard/activity">
                        <Button variant="outline" size="sm">View All</Button>
                    </Link>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="text-center py-8 text-muted-foreground">
                            <Clock className="h-12 w-12 mx-auto mb-2 opacity-50 animate-spin" />
                            <p>Loading activity...</p>
                        </div>
                    ) : recentLogs.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No recent activity</p>
                            <p className="text-sm mt-2">Activity will appear here when users perform actions</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {recentLogs.map((log) => (
                                <ActivityLogItem key={log.id} log={log} />
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
