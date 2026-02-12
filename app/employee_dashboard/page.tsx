"use client";

import { EmployeeSidebar } from "@/components/layout/EmployeeSidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckSquare, Clock, ListTodo, Zap, Play, Square, Calendar, Briefcase, AlertCircle, CheckCircle2, Circle, ArrowRight, TrendingUp, Building2 } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";
import Link from "next/link";

interface Task {
    id: string;
    task_name: string;
    status: string;
    priority: string;
    due_date?: string;
    created_at: string;
    job: {
        id: string;
        job_name: string;
        job_number?: string;
        client: {
            company_name: string;
        };
    };
}

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number;
    task_assignment: {
        task: {
            id: string;
            task_name: string;
        };
    };
}

export default function EmployeeDashboardPage() {
    const { toast } = useToast();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [activeTimer, setActiveTimer] = useState<TimeEntry | null>(null);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [loading, setLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    useEffect(() => {
        fetchData();
        // Update timer display every second
        const timerInterval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        // Refresh data every 30 seconds
        const dataInterval = setInterval(fetchData, 30000);
        return () => {
            clearInterval(timerInterval);
            clearInterval(dataInterval);
        };
    }, []);

    const fetchData = async () => {
        try {
            const [tasksRes, timeRes] = await Promise.all([
                fetch('/api/tasks'),
                fetch('/api/time-entries')
            ]);
            
            const tasksData = await tasksRes.json();
            const timeData = await timeRes.json();

            if (tasksData.success) {
                setTasks(tasksData.data || []);
            }
            if (timeData.success) {
                setTimeEntries(timeData.data || []);
                const active = timeData.data.find((entry: TimeEntry) => !entry.end_time);
                setActiveTimer(active || null);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const calculateElapsedTime = (startTime: string) => {
        const start = new Date(startTime);
        const diffMs = currentTime.getTime() - start.getTime();
        if (diffMs < 0) return "0h 0m 0s";
        const seconds = Math.floor((diffMs / 1000) % 60);
        const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
        const hours = Math.floor((diffMs / (1000 * 60 * 60)));
        return `${hours}h ${minutes}m ${seconds}s`;
    };

    const stopTimer = async () => {
        if (!activeTimer) return;
        try {
            const response = await fetch(`/api/time-entries/${activeTimer.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ end_time: new Date().toISOString() }),
            });

            const data = await response.json();
            if (data.success) {
                toast({
                    title: "Timer Stopped",
                    description: "Time entry has been saved successfully.",
                });
                fetchData();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to stop timer",
                variant: "destructive",
            });
        }
    };

    const stats = {
        total: tasks.length,
        inProgress: tasks.filter(t => t.status === 'in_progress').length,
        completed: tasks.filter(t => t.status === 'completed').length,
        pending: tasks.filter(t => t.status === 'pending').length,
        overdue: tasks.filter(t => {
            if (!t.due_date) return false;
            return new Date(t.due_date) < new Date() && t.status !== 'completed';
        }).length,
    };

    // Get recent/pending tasks (top 5)
    const pendingTasks = tasks
        .filter(t => t.status === 'pending' || t.status === 'in_progress')
        .sort((a, b) => {
            // Sort by priority first, then due date
            if (a.priority === 'high' && b.priority !== 'high') return -1;
            if (b.priority === 'high' && a.priority !== 'high') return 1;
            if (a.due_date && b.due_date) {
                return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
            }
            return 0;
        })
        .slice(0, 5);

    // Calculate total hours logged today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayEntries = timeEntries.filter(entry => {
        if (!entry.end_time) return false;
        const entryDate = new Date(entry.start_time);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() === today.getTime();
    });
    const todayHours = Math.round(
        todayEntries.reduce((sum, entry) => sum + (entry.duration_minutes || 0), 0) / 60 * 10
    ) / 10;

    return (
        <div className="flex h-screen">
            <EmployeeSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Sticky Header */}
                <div className="sticky top-0 z-20 bg-background border-b">
                    <DashboardHeader
                        title="Dashboard"
                        description="Welcome back! Here's your overview"
                    />
                    
                    {/* Active Timer Banner */}
                    {activeTimer && (
                        <div className="px-6 pb-4">
                            <Card className="border-primary/50 bg-gradient-to-r from-primary/5 to-primary/10 shadow-sm">
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-11 w-11 rounded-full bg-primary/20 flex items-center justify-center ring-2 ring-primary/20">
                                                <Clock className="h-5 w-5 text-primary animate-pulse" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-foreground">Active Timer</p>
                                                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 max-w-md">
                                                    {activeTimer.task_assignment.task.task_name}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="text-right">
                                                <p className="text-3xl font-mono font-bold text-primary tabular-nums">
                                                    {calculateElapsedTime(activeTimer.start_time)}
                                                </p>
                                            </div>
                                            <Button
                                                variant="destructive"
                                                size="default"
                                                onClick={stopTimer}
                                                className="shadow-sm"
                                            >
                                                <Square className="h-4 w-4 mr-2" />
                                                Stop Timer
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}
                </div>

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto bg-muted/20">
                    <div className="p-6 max-w-7xl mx-auto space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                            <Card className="p-4 border shadow-sm hover:shadow transition-shadow">
                                <div className="text-3xl font-bold mb-1">{stats.total}</div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Tasks</div>
                            </Card>
                            <Card className="p-4 border shadow-sm hover:shadow transition-shadow border-blue-200 dark:border-blue-800">
                                <div className="text-3xl font-bold mb-1 text-blue-600 dark:text-blue-400">{stats.inProgress}</div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">In Progress</div>
                            </Card>
                            <Card className="p-4 border shadow-sm hover:shadow transition-shadow border-orange-200 dark:border-orange-800">
                                <div className="text-3xl font-bold mb-1 text-orange-600 dark:text-orange-400">{stats.pending}</div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Pending</div>
                            </Card>
                            <Card className="p-4 border shadow-sm hover:shadow transition-shadow border-green-200 dark:border-green-800">
                                <div className="text-3xl font-bold mb-1 text-green-600 dark:text-green-400">{stats.completed}</div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Completed</div>
                            </Card>
                            <Card className="p-4 border shadow-sm hover:shadow transition-shadow border-red-200 dark:border-red-800">
                                <div className="text-3xl font-bold mb-1 text-red-600 dark:text-red-400">{stats.overdue}</div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Overdue</div>
                            </Card>
                        </div>

                        {/* Today's Hours */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <TrendingUp className="h-5 w-5" />
                                    Today's Activity
                                </CardTitle>
                                <CardDescription>Time logged today</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="text-4xl font-bold text-primary mb-2">{todayHours}h</div>
                                <p className="text-sm text-muted-foreground">
                                    {todayEntries.length} time entry{todayEntries.length !== 1 ? 'ies' : ''} logged today
                                </p>
                            </CardContent>
                        </Card>

                        {/* Quick Actions */}
                        <div className="grid md:grid-cols-2 gap-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Quick Actions</CardTitle>
                                    <CardDescription>Common tasks and shortcuts</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <Link href="/employee_dashboard/tasks">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <ListTodo className="h-5 w-5 mr-3" />
                                            <div className="text-left">
                                                <div className="font-medium">View All Tasks</div>
                                                <div className="text-xs text-muted-foreground">Manage your complete task list</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                    <Link href="/employee_dashboard/time-tracking">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <Clock className="h-5 w-5 mr-3" />
                                            <div className="text-left">
                                                <div className="font-medium">Time Tracking</div>
                                                <div className="text-xs text-muted-foreground">View time entries and reports</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                </CardContent>
                            </Card>

                            {/* Pending Tasks Preview */}
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle>Priority Tasks</CardTitle>
                                        <CardDescription>Tasks requiring your attention</CardDescription>
                                    </div>
                                    {pendingTasks.length > 0 && (
                                        <Link href="/employee_dashboard/tasks">
                                            <Button variant="ghost" size="sm">
                                                View All
                                                <ArrowRight className="h-4 w-4 ml-1" />
                                            </Button>
                                        </Link>
                                    )}
                                </CardHeader>
                                <CardContent>
                                    {loading ? (
                                        <div className="text-center py-8">
                                            <Clock className="h-6 w-6 animate-spin mx-auto mb-2 text-muted-foreground" />
                                            <p className="text-sm text-muted-foreground">Loading...</p>
                                        </div>
                                    ) : pendingTasks.length === 0 ? (
                                        <div className="text-center py-8">
                                            <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-500 opacity-50" />
                                            <p className="text-sm font-medium text-muted-foreground">All caught up!</p>
                                            <p className="text-xs text-muted-foreground mt-1">No pending tasks</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {pendingTasks.map((task) => (
                                                <div
                                                    key={task.id}
                                                    onClick={() => {
                                                        setSelectedTask(task);
                                                        setIsDetailsOpen(true);
                                                    }}
                                                    className="p-4 rounded-lg border-2 hover:border-primary/50 hover:shadow-md cursor-pointer transition-all group bg-card"
                                                >
                                                    <div className="flex items-start gap-4">
                                                        {/* Status Indicator */}
                                                        <div className="pt-1 flex-shrink-0">
                                                            {task.status === 'in_progress' ? (
                                                                <div className="relative">
                                                                    <Circle className="h-5 w-5 text-blue-600 fill-current" />
                                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                                        <div className="h-2 w-2 bg-blue-600 rounded-full animate-pulse" />
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <Circle className="h-5 w-5 text-muted-foreground" />
                                                            )}
                                                        </div>

                                                        {/* Task Content */}
                                                        <div className="flex-1 min-w-0 space-y-3">
                                                            {/* Task Title */}
                                                            <div className="flex items-start justify-between gap-3">
                                                                <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                                                                    {task.task_name}
                                                                </h3>
                                                                {task.priority === 'high' && (
                                                                    <Badge variant="destructive" className="text-xs flex-shrink-0">High</Badge>
                                                                )}
                                                            </div>

                                                            {/* Client & Job Info - Prominent */}
                                                            <div className="bg-muted/50 rounded-lg p-3 border space-y-2">
                                                                <div className="flex items-center gap-2">
                                                                    <Building2 className="h-4 w-4 text-primary flex-shrink-0" />
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Client</p>
                                                                        <p className="text-sm font-bold text-foreground truncate">{task.job.client.company_name}</p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 pt-2 border-t">
                                                                    <Briefcase className="h-4 w-4 text-primary flex-shrink-0" />
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Job</p>
                                                                        <p className="text-sm font-semibold text-foreground truncate">{task.job.job_name}</p>
                                                                        {task.job.job_number && (
                                                                            <p className="text-xs font-mono text-muted-foreground mt-0.5">{task.job.job_number}</p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Due Date */}
                                                            {task.due_date && (
                                                                <div className="flex items-center gap-2 text-sm">
                                                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                                                    <span className="font-medium text-foreground">
                                                                        Due {new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>

            {/* Task Details Dialog */}
            {selectedTask && (
                <TaskDetailsDialog
                    open={isDetailsOpen}
                    onClose={() => {
                        setIsDetailsOpen(false);
                        setSelectedTask(null);
                    }}
                    task={selectedTask}
                    viewMode="employee"
                    onUpdate={fetchData}
                />
            )}
        </div>
    );
}
