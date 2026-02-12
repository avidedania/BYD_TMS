"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Briefcase, CheckSquare, Clock, BookOpen, ArrowRight, Calendar, User, FileText, TrendingUp } from "lucide-react";
import { ActivityLogItem } from "@/components/activity/ActivityLogItem";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { WorkflowGuide } from "@/components/shared/WorkflowGuide";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";

interface PendingTask {
    id: string;
    task_name: string;
    due_date?: string;
    priority?: string;
    job: {
        job_name: string;
        client: {
            company_name: string;
        };
    };
    task_assignments?: Array<{
        employee: {
            full_name: string;
        };
    }>;
}

export default function AdminDashboardPage() {
    const [recentLogs, setRecentLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showWorkflowGuide, setShowWorkflowGuide] = useState(false);
    const [pendingTasks, setPendingTasks] = useState<PendingTask[]>([]);
    const [loadingPendingTasks, setLoadingPendingTasks] = useState(true);
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [isTaskDetailsOpen, setIsTaskDetailsOpen] = useState(false);
    const [stats, setStats] = useState({
        employees: 0,
        clients: 0,
        activeJobs: 0,
        pendingTasks: 0,
    });

    useEffect(() => {
        // Load all data in parallel for better performance
        Promise.all([fetchRecentActivity(), fetchStats(), fetchPendingTasks()]);
    }, []);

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

    const fetchPendingTasks = async () => {
        setLoadingPendingTasks(true);
        try {
            const response = await fetch('/api/tasks?status=pending&limit=10');
            const data = await response.json();
            if (data.success) {
                setPendingTasks(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching pending tasks:', error);
        } finally {
            setLoadingPendingTasks(false);
        }
    };

    const fetchRecentActivity = async () => {
        try {
            const response = await fetch('/api/activity-logs?limit=5');
            const data = await response.json();
            if (data.success) {
                setRecentLogs(data.data);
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
            href: "/admin_dashboard/employees",
            color: "text-blue-600",
        },
        {
            title: "Total Clients",
            value: stats.clients.toString(),
            icon: Briefcase,
            description: "Active clients",
            href: "/admin_dashboard/clients",
            color: "text-green-600",
        },
        {
            title: "Active Jobs",
            value: stats.activeJobs.toString(),
            icon: Briefcase,
            description: "In progress",
            href: "/admin_dashboard/jobs?status=active",
            color: "text-purple-600",
        },
        {
            title: "Pending Tasks",
            value: stats.pendingTasks.toString(),
            icon: CheckSquare,
            description: "To be completed",
            href: "/admin_dashboard/tasks?status=pending",
            color: "text-orange-600",
        },
    ];

    const handleTaskClick = (task: PendingTask) => {
        setSelectedTask(task);
        setIsTaskDetailsOpen(true);
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return "No due date";
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getPriorityColor = (priority?: string) => {
        switch (priority) {
            case 'high': return 'destructive';
            case 'medium': return 'default';
            case 'low': return 'secondary';
            default: return 'secondary';
        }
    };

    return (
        <div className="space-y-6">
            <DashboardHeader
                title="Admin Dashboard"
                description="Welcome to the admin dashboard"
            />

            {/* Stats Grid - Clickable Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {statsCards.map((stat) => (
                    <Link key={stat.title} href={stat.href}>
                        <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                                <stat.icon className={`h-4 w-4 ${stat.color} group-hover:scale-110 transition-transform`} />
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-2xl font-bold">{stat.value}</div>
                                        <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
                                    </div>
                                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                ))}
            </div>

            {/* Main Content Grid */}
            <div className="grid gap-6 lg:grid-cols-3">
                {/* Left Column - Pending Tasks & Recent Activity */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Pending Tasks Widget */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <CheckSquare className="h-5 w-5 text-orange-600" />
                                    Pending Tasks
                                </CardTitle>
                                <CardDescription>
                                    {stats.pendingTasks > 0 
                                        ? `${stats.pendingTasks} task${stats.pendingTasks !== 1 ? 's' : ''} requiring attention`
                                        : "No pending tasks"}
                                </CardDescription>
                            </div>
                            {stats.pendingTasks > 0 && (
                                <Link href="/admin_dashboard/tasks?status=pending">
                                    <Button variant="outline" size="sm" className="gap-2">
                                        View All
                                        <ArrowRight className="h-4 w-4" />
                                    </Button>
                                </Link>
                            )}
                        </CardHeader>
                        <CardContent>
                            {loadingPendingTasks ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    <Clock className="h-12 w-12 mx-auto mb-2 opacity-50 animate-spin" />
                                    <p>Loading tasks...</p>
                                </div>
                            ) : pendingTasks.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    <CheckSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                    <p>No pending tasks</p>
                                    <p className="text-sm mt-2">All tasks are up to date!</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Task</TableHead>
                                                <TableHead>Job / Client</TableHead>
                                                <TableHead>Assigned To</TableHead>
                                                <TableHead>Due Date</TableHead>
                                                <TableHead>Priority</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {pendingTasks.slice(0, 5).map((task) => (
                                                <TableRow 
                                                    key={task.id}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => handleTaskClick(task)}
                                                >
                                                    <TableCell className="font-medium">
                                                        {task.task_name}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-sm">
                                                            <div className="font-medium">{task.job?.job_name}</div>
                                                            <div className="text-muted-foreground text-xs">
                                                                {task.job?.client?.company_name}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {task.task_assignments && task.task_assignments.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {task.task_assignments.slice(0, 2).map((assignment: any, idx: number) => (
                                                                    <Badge key={idx} variant="outline" className="text-xs">
                                                                        {assignment.employee?.full_name}
                                                                    </Badge>
                                                                ))}
                                                                {task.task_assignments.length > 2 && (
                                                                    <Badge variant="outline" className="text-xs">
                                                                        +{task.task_assignments.length - 2}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground text-sm">Unassigned</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1 text-sm">
                                                            <Calendar className="h-3 w-3 text-muted-foreground" />
                                                            {formatDate(task.due_date)}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={getPriorityColor(task.priority)}>
                                                            {task.priority || 'medium'}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                    {pendingTasks.length > 5 && (
                                        <div className="text-center pt-2">
                                            <Link href="/admin_dashboard/tasks?status=pending">
                                                <Button variant="ghost" size="sm" className="gap-2">
                                                    View {pendingTasks.length - 5} more tasks
                                                    <ArrowRight className="h-4 w-4" />
                                                </Button>
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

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

                {/* Right Column - Quick Actions & Reporting */}
                <div className="space-y-6">
                    {/* Quick Actions */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle>Quick Actions</CardTitle>
                                    <CardDescription>Common tasks and shortcuts</CardDescription>
                                </div>
                                <Button 
                                    variant="outline" 
                                    size="sm"
                                    onClick={() => setShowWorkflowGuide(true)}
                                    className="gap-2"
                                >
                                    <BookOpen className="h-4 w-4" />
                                    Guide
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3">
                                <Link
                                    href="/admin_dashboard/employees"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <Users className="h-5 w-5 text-blue-600" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Manage Employees</p>
                                        <p className="text-xs text-muted-foreground">Add or edit employees</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/clients"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <Briefcase className="h-5 w-5 text-green-600" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Manage Clients</p>
                                        <p className="text-xs text-muted-foreground">Add or edit clients</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/jobs"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <Briefcase className="h-5 w-5 text-purple-600" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Create Job</p>
                                        <p className="text-xs text-muted-foreground">Start a new job</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/time-tracking"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <Clock className="h-5 w-5 text-orange-600" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Time Tracking</p>
                                        <p className="text-xs text-muted-foreground">View time entries & reports</p>
                                    </div>
                                </Link>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Reporting Quick Links */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-blue-600" />
                                Reporting & Analytics
                            </CardTitle>
                            <CardDescription>View detailed reports and analytics</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3">
                                <Link
                                    href="/admin_dashboard/time-tracking"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Time Entries</p>
                                        <p className="text-xs text-muted-foreground">Who did what and when</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/jobs"
                                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors"
                                >
                                    <FileText className="h-4 w-4 text-muted-foreground" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Client Progress</p>
                                        <p className="text-xs text-muted-foreground">Work stage for each client</p>
                                    </div>
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Workflow Guide Dialog */}
            <Dialog open={showWorkflowGuide} onOpenChange={setShowWorkflowGuide}>
                <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                    <WorkflowGuide onClose={() => setShowWorkflowGuide(false)} />
                </DialogContent>
            </Dialog>

            {/* Analytics Charts */}
            <Card>
                <CardHeader>
                    <CardTitle>Analytics</CardTitle>
                    <CardDescription>Visual insights into your operations</CardDescription>
                </CardHeader>
                <CardContent>
                    <DashboardCharts />
                </CardContent>
            </Card>

            {/* Task Details Dialog */}
            {selectedTask && (
                <TaskDetailsDialog
                    open={isTaskDetailsOpen}
                    onClose={() => {
                        setIsTaskDetailsOpen(false);
                        setSelectedTask(null);
                    }}
                    task={selectedTask}
                    viewMode="admin"
                    onUpdate={() => {
                        fetchPendingTasks();
                        fetchStats();
                    }}
                />
            )}

            {/* Workflow Guide Dialog */}
            <Dialog open={showWorkflowGuide} onOpenChange={setShowWorkflowGuide}>
                <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                    <WorkflowGuide onClose={() => setShowWorkflowGuide(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
