"use client";

import { EmployeeSidebar } from "@/components/layout/EmployeeSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckSquare, Clock, ListTodo, Zap } from "lucide-react";
import { useEffect, useState } from "react";

export default function EmployeeDashboardPage() {
    const [stats, setStats] = useState({
        myTasks: 0,
        inProgress: 0,
        completed: 0,
        hoursLogged: 0,
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            // Fetch tasks
            const tasksRes = await fetch('/api/tasks');
            const tasksData = await tasksRes.json();

            // Fetch time entries
            const timeRes = await fetch('/api/time-entries');
            const timeData = await timeRes.json();

            if (tasksData.success) {
                const tasks = tasksData.data;
                setStats({
                    myTasks: tasks.length,
                    inProgress: tasks.filter((t: any) => t.status === 'in_progress').length,
                    completed: tasks.filter((t: any) => t.status === 'completed').length,
                    hoursLogged: timeData.success
                        ? Math.round(timeData.data.reduce((sum: number, entry: any) =>
                            sum + (entry.duration_minutes || 0), 0) / 60)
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
            <EmployeeSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">Employee Dashboard</h1>
                            <p className="text-sm text-muted-foreground">Welcome back! Here's your overview</p>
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
                                    <CardTitle className="text-sm font-medium">My Tasks</CardTitle>
                                    <ListTodo className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.myTasks}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Total assigned tasks
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">In Progress</CardTitle>
                                    <Zap className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.inProgress}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Active tasks
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Completed</CardTitle>
                                    <CheckSquare className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.completed}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Tasks finished
                                    </p>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Hours Logged</CardTitle>
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">{loading ? '...' : stats.hoursLogged}h</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Total time tracked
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
                                        href="/employee_dashboard/tasks"
                                        className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                                    >
                                        <ListTodo className="h-8 w-8 text-primary" />
                                        <div>
                                            <p className="font-medium">View My Tasks</p>
                                            <p className="text-sm text-muted-foreground">See all assigned tasks</p>
                                        </div>
                                    </a>
                                    <a
                                        href="/employee_dashboard/time-tracking"
                                        className="flex items-center gap-3 p-4 rounded-lg border hover:bg-accent transition-colors"
                                    >
                                        <Clock className="h-8 w-8 text-primary" />
                                        <div>
                                            <p className="font-medium">Track Time</p>
                                            <p className="text-sm text-muted-foreground">Start timer on tasks</p>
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
