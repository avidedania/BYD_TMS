"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
    Briefcase, 
    CheckCircle2, 
    Clock, 
    AlertTriangle, 
    TrendingUp,
    BarChart3,
    Activity,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    Loader2
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface DashboardStats {
    totalJobs: number;
    totalProcesses: number;
    pendingProcesses: number;
    inProgressProcesses: number;
    completedProcesses: number;
    overdueProcesses: number;
    totalHoursThisWeek: number;
    completionRate: number;
}

interface RecentProcess {
    id: string;
    name: string;
    jobName: string;
    clientName: string;
    status: string;
    progress: number;
    dueDate?: string;
    priority?: string;
}

export default function ContributorDashboardPage() {
    const { toast } = useToast();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState<DashboardStats>({
        totalJobs: 0,
        totalProcesses: 0,
        pendingProcesses: 0,
        inProgressProcesses: 0,
        completedProcesses: 0,
        overdueProcesses: 0,
        totalHoursThisWeek: 0,
        completionRate: 0,
    });
    const [recentProcesses, setRecentProcesses] = useState<RecentProcess[]>([]);

    useEffect(() => {
        if (user?.id) {
            fetchDashboardData();
        }
    }, [user?.id]);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/job-processes?contributor_id=${user?.id}`);
            const data = await res.json();
            
            if (data.success) {
                const processes = data.data || [];
                const now = new Date();
                
                // Calculate unique jobs
                const uniqueJobs = new Set(processes.map((p: any) => p.job?.id)).size;
                
                // Calculate stats based on assignments
                let pending = 0, inProgress = 0, completed = 0, overdue = 0;
                const recentList: RecentProcess[] = [];
                
                processes.forEach((p: any) => {
                    const myAssignment = p.assignments?.find((a: any) => 
                        a.contributor_id === user?.id || a.employee_id === user?.id
                    );
                    
                    if (myAssignment) {
                        const status = myAssignment.status || 'pending';
                        const progress = myAssignment.progress || 0;
                        
                        if (status === 'completed' || progress === 100) {
                            completed++;
                        } else if (status === 'in_progress' || progress > 0) {
                            inProgress++;
                        } else {
                            pending++;
                        }
                        
                        // Check overdue
                        if (p.due_date && new Date(p.due_date) < now && status !== 'completed' && progress < 100) {
                            overdue++;
                        }
                        
                        // Add to recent list
                        recentList.push({
                            id: p.id,
                            name: p.process?.name || 'Unknown Process',
                            jobName: p.job?.job_name || 'Unknown Job',
                            clientName: p.job?.client?.company_name || 'Unknown Client',
                            status: status,
                            progress: progress,
                            dueDate: p.due_date,
                            priority: myAssignment.priority || 'medium'
                        });
                    }
                });
                
                const total = pending + inProgress + completed;
                const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
                
                setStats({
                    totalJobs: uniqueJobs,
                    totalProcesses: total,
                    pendingProcesses: pending,
                    inProgressProcesses: inProgress,
                    completedProcesses: completed,
                    overdueProcesses: overdue,
                    totalHoursThisWeek: 0, // TODO: Calculate from time entries
                    completionRate: completionRate,
                });
                
                // Sort by due date and get recent
                setRecentProcesses(
                    recentList
                        .sort((a, b) => {
                            if (!a.dueDate) return 1;
                            if (!b.dueDate) return -1;
                            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
                        })
                        .slice(0, 5)
                );
            }
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            toast({
                title: "Error",
                description: "Failed to fetch dashboard data",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-500';
            case 'in_progress': return 'bg-blue-500';
            case 'blocked': return 'bg-red-500';
            default: return 'bg-gray-400';
        }
    };

    const getPriorityBadge = (priority: string) => {
        switch (priority) {
            case 'high': return <Badge variant="destructive" className="text-xs">High</Badge>;
            case 'low': return <Badge variant="secondary" className="text-xs">Low</Badge>;
            default: return <Badge variant="outline" className="text-xs">Medium</Badge>;
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[80vh]">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                    <p className="text-muted-foreground">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                    <p className="text-muted-foreground">Welcome back! Here's your work overview.</p>
                </div>
                <Link href="/contributor_dashboard/assigned-processes">
                    <Button>
                        View All Processes
                        <ArrowUpRight className="ml-2 h-4 w-4" />
                    </Button>
                </Link>
            </div>

            {/* Stats Cards - Primary Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border-l-4 border-l-blue-500">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">Total Jobs</p>
                                <p className="text-3xl font-bold">{stats.totalJobs}</p>
                            </div>
                            <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                                <Briefcase className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-purple-500">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">Total Processes</p>
                                <p className="text-3xl font-bold">{stats.totalProcesses}</p>
                            </div>
                            <div className="h-12 w-12 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                                <Activity className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-green-500">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">Completed</p>
                                <p className="text-3xl font-bold">{stats.completedProcesses}</p>
                            </div>
                            <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-l-4 border-l-orange-500">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-muted-foreground">Completion Rate</p>
                                <p className="text-3xl font-bold">{stats.completionRate}%</p>
                            </div>
                            <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                                <TrendingUp className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Stats Cards - Secondary Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                                <Clock className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-400">{stats.pendingProcesses}</p>
                                <p className="text-sm text-yellow-600 dark:text-yellow-500">Pending</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                                <Activity className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{stats.inProgressProcesses}</p>
                                <p className="text-sm text-blue-600 dark:text-blue-500">In Progress</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                                <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-red-700 dark:text-red-400">{stats.overdueProcesses}</p>
                                <p className="text-sm text-red-600 dark:text-red-500">Overdue</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{stats.completedProcesses}</p>
                                <p className="text-sm text-emerald-600 dark:text-emerald-500">Completed</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Charts & Recent Activity Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Progress Overview Chart */}
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5" />
                            Work Progress Overview
                        </CardTitle>
                        <CardDescription>Your task completion status</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-6">
                            {/* Pending */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="flex items-center gap-2">
                                        <div className="h-3 w-3 rounded-full bg-yellow-500" />
                                        Pending
                                    </span>
                                    <span className="font-medium">{stats.pendingProcesses} tasks</span>
                                </div>
                                <Progress 
                                    value={stats.totalProcesses > 0 ? (stats.pendingProcesses / stats.totalProcesses) * 100 : 0} 
                                    className="h-2 bg-yellow-100 dark:bg-yellow-900/30"
                                />
                            </div>
                            
                            {/* In Progress */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="flex items-center gap-2">
                                        <div className="h-3 w-3 rounded-full bg-blue-500" />
                                        In Progress
                                    </span>
                                    <span className="font-medium">{stats.inProgressProcesses} tasks</span>
                                </div>
                                <Progress 
                                    value={stats.totalProcesses > 0 ? (stats.inProgressProcesses / stats.totalProcesses) * 100 : 0} 
                                    className="h-2 bg-blue-100 dark:bg-blue-900/30"
                                />
                            </div>
                            
                            {/* Completed */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="flex items-center gap-2">
                                        <div className="h-3 w-3 rounded-full bg-green-500" />
                                        Completed
                                    </span>
                                    <span className="font-medium">{stats.completedProcesses} tasks</span>
                                </div>
                                <Progress 
                                    value={stats.totalProcesses > 0 ? (stats.completedProcesses / stats.totalProcesses) * 100 : 0} 
                                    className="h-2 bg-green-100 dark:bg-green-900/30"
                                />
                            </div>

                            {/* Overdue */}
                            {stats.overdueProcesses > 0 && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-2">
                                            <div className="h-3 w-3 rounded-full bg-red-500" />
                                            Overdue
                                        </span>
                                        <span className="font-medium text-red-600">{stats.overdueProcesses} tasks</span>
                                    </div>
                                    <Progress 
                                        value={stats.totalProcesses > 0 ? (stats.overdueProcesses / stats.totalProcesses) * 100 : 0} 
                                        className="h-2 bg-red-100 dark:bg-red-900/30"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Overall Progress Circle */}
                        <div className="mt-8 flex items-center justify-center">
                            <div className="relative h-32 w-32">
                                <svg className="h-32 w-32 -rotate-90">
                                    <circle
                                        cx="64"
                                        cy="64"
                                        r="56"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="12"
                                        className="text-muted/20"
                                    />
                                    <circle
                                        cx="64"
                                        cy="64"
                                        r="56"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="12"
                                        strokeDasharray={`${stats.completionRate * 3.52} 352`}
                                        className="text-primary transition-all duration-500"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-3xl font-bold">{stats.completionRate}%</span>
                                    <span className="text-xs text-muted-foreground">Complete</span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Recent/Upcoming Tasks */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Calendar className="h-5 w-5" />
                            Upcoming Tasks
                        </CardTitle>
                        <CardDescription>Your next priorities</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {recentProcesses.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-8 text-center">
                                <CheckCircle2 className="h-12 w-12 text-muted-foreground/30 mb-3" />
                                <p className="text-sm text-muted-foreground">No pending tasks</p>
                                <p className="text-xs text-muted-foreground mt-1">You're all caught up!</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentProcesses.map((process) => (
                                    <Link
                                        key={process.id}
                                        href={`/contributor_dashboard/assigned-processes?selected=${process.id}`}
                                        className="block"
                                    >
                                        <div className="p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer group">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                                                        {process.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground truncate">
                                                        {process.clientName} • {process.jobName}
                                                    </p>
                                                </div>
                                                {getPriorityBadge(process.priority || 'medium')}
                                            </div>
                                            <div className="mt-2 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className={`h-2 w-2 rounded-full ${getStatusColor(process.status)}`} />
                                                    <span className="text-xs capitalize">{process.status.replace('_', ' ')}</span>
                                                </div>
                                                {process.dueDate && (
                                                    <span className={`text-xs ${new Date(process.dueDate) < new Date() ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
                                                        {new Date(process.dueDate).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-2">
                                                <div className="flex items-center justify-between text-xs mb-1">
                                                    <span className="text-muted-foreground">Progress</span>
                                                    <span className="font-medium">{process.progress}%</span>
                                                </div>
                                                <Progress value={process.progress} className="h-1.5" />
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}

                        {recentProcesses.length > 0 && (
                            <Link href="/contributor_dashboard/assigned-processes">
                                <Button variant="outline" className="w-full mt-4">
                                    View All Processes
                                    <ArrowUpRight className="ml-2 h-4 w-4" />
                                </Button>
                            </Link>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
