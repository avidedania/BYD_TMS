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
    ArrowRight,
    Loader2,
    X,
    ListTodo
} from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { getJobProcessDisplayName } from "@/lib/process-display";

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
    const router = useRouter();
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
    const [bannerDismissed, setBannerDismissed] = useState(() => {
        if (typeof window === "undefined") return false;
        return sessionStorage.getItem("contributor_pending_overdue_banner_dismissed") === "1";
    });
    const [reminderPopupOpen, setReminderPopupOpen] = useState(false);

    const handleDismissBanner = () => {
        setBannerDismissed(true);
        sessionStorage.setItem("contributor_pending_overdue_banner_dismissed", "1");
    };

    const handleDismissReminderPopup = (rememberForSession: boolean = false) => {
        setReminderPopupOpen(false);
        if (rememberForSession && typeof window !== "undefined") {
            sessionStorage.setItem("contributor_reminder_later", "1");
        }
    };

    const handleViewPending = () => {
        handleDismissReminderPopup();
        router.push("/contributor_dashboard/assigned-processes?status=pending");
    };

    const handleViewOverdue = () => {
        handleDismissReminderPopup();
        router.push("/contributor_dashboard/assigned-processes?overdue=true");
    };

    useEffect(() => {
        if (user?.id) {
            fetchDashboardData();
        }
    }, [user?.id]);

    // Show reminder popup when dashboard loads and there are pending/overdue (unless they clicked "I'll check later" this session)
    useEffect(() => {
        if (loading || (stats.pendingProcesses === 0 && stats.overdueProcesses === 0)) return;
        if (typeof window !== "undefined" && sessionStorage.getItem("contributor_reminder_later") === "1") return;
        setReminderPopupOpen(true);
    }, [loading, stats.pendingProcesses, stats.overdueProcesses]);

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
                        
                        // Add to recent list (only pending and in-progress, not completed)
                        if (status !== 'completed' && progress < 100) {
                            recentList.push({
                                id: p.id,
                                name: getJobProcessDisplayName(p.process?.name || 'Unknown Process', {
                                    isRevision: p.is_revision,
                                    revisionNumber: p.revision_number
                                }),
                                jobName: p.job?.job_name || 'Unknown Job',
                                clientName: p.job?.client?.company_name || 'Unknown Client',
                                status: status,
                                progress: progress,
                                dueDate: p.due_date,
                                priority: myAssignment.priority || 'medium'
                            });
                        }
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

    const showPendingOverdueBanner =
        !bannerDismissed && (stats.pendingProcesses > 0 || stats.overdueProcesses > 0);

    return (
        <div className="space-y-6">
            {/* Reminder popup — Quick check-in */}
            <Dialog open={reminderPopupOpen} onOpenChange={(open) => !open && handleDismissReminderPopup(false)}>
                <DialogContent className="sm:max-w-sm border-2 border-red-500 dark:border-red-600 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-base font-semibold">
                            Quick check-in
                        </DialogTitle>
                        <DialogDescription className="text-sm">
                            A gentle reminder about your work
                        </DialogDescription>
                    </DialogHeader>
                    <p className="text-sm text-muted-foreground">
                        You have {stats.pendingProcesses > 0 && <>{stats.pendingProcesses} pending</>}
                        {stats.pendingProcesses > 0 && stats.overdueProcesses > 0 && " and "}
                        {stats.overdueProcesses > 0 && <>{stats.overdueProcesses} overdue</>}{" "}
                        task{(stats.pendingProcesses + stats.overdueProcesses) !== 1 ? "s" : ""}. No rush — whenever you're ready.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        {stats.pendingProcesses > 0 && (
                            <Button size="sm" onClick={handleViewPending} className="gap-1.5">
                                <ListTodo className="h-3.5 w-3.5" />
                                View pending ({stats.pendingProcesses})
                            </Button>
                        )}
                        {stats.overdueProcesses > 0 && (
                            <Button size="sm" variant="outline" onClick={handleViewOverdue} className="gap-1.5">
                                <Clock className="h-3.5 w-3.5" />
                                View overdue ({stats.overdueProcesses})
                            </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => handleDismissReminderPopup(true)} className="text-muted-foreground">
                            I'll check later
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Pending / Overdue notification banner */}
            {showPendingOverdueBanner && (
                <Alert variant="default" className="border-amber-500/50 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-500/30">
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <div className="flex flex-1 items-center justify-between gap-4">
                        <div>
                            <AlertTitle className="text-amber-800 dark:text-amber-200">
                                Tasks need your attention
                            </AlertTitle>
                            <AlertDescription>
                                You have{" "}
                                {stats.pendingProcesses > 0 && (
                                    <span className="font-medium">{stats.pendingProcesses} pending</span>
                                )}
                                {stats.pendingProcesses > 0 && stats.overdueProcesses > 0 && " and "}
                                {stats.overdueProcesses > 0 && (
                                    <span className="font-medium">{stats.overdueProcesses} overdue</span>
                                )}{" "}
                                task{stats.pendingProcesses + stats.overdueProcesses !== 1 ? "s" : ""}.
                                {stats.overdueProcesses > 0 ? (
                                    <Link
                                        href="/contributor_dashboard/assigned-processes?overdue=true"
                                        className="ml-1.5 inline-flex items-center font-medium text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:no-underline"
                                    >
                                        View overdue processes
                                        <ArrowRight className="ml-0.5 h-3.5 w-3.5" />
                                    </Link>
                                ) : (
                                    <Link
                                        href="/contributor_dashboard/assigned-processes?status=pending"
                                        className="ml-1.5 inline-flex items-center font-medium text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:no-underline"
                                    >
                                        View pending processes
                                        <ArrowRight className="ml-0.5 h-3.5 w-3.5" />
                                    </Link>
                                )}
                            </AlertDescription>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="shrink-0 text-amber-700 hover:bg-amber-200/50 dark:text-amber-300 dark:hover:bg-amber-800/30"
                            onClick={handleDismissBanner}
                            aria-label="Dismiss"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </Alert>
            )}

            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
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
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Link href="/contributor_dashboard/assigned-processes">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
                            <Briefcase className="h-4 w-4 text-blue-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.totalJobs}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Active jobs</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/contributor_dashboard/assigned-processes">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Processes</CardTitle>
                            <Activity className="h-4 w-4 text-purple-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.totalProcesses}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Assigned processes</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/contributor_dashboard/assigned-processes?status=completed">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Completed</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-green-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.completedProcesses}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Finished tasks</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                        <TrendingUp className="h-4 w-4 text-orange-600 group-hover:scale-110 transition-transform" />
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-2xl font-bold">{stats.completionRate}%</div>
                                <p className="text-xs text-muted-foreground mt-1">Success rate</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Stats Cards - Secondary Row */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Link href="/contributor_dashboard/assigned-processes?status=pending">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Pending</CardTitle>
                            <Clock className="h-4 w-4 text-yellow-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.pendingProcesses}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Awaiting start</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/contributor_dashboard/assigned-processes?status=in_progress">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
                            <Activity className="h-4 w-4 text-blue-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.inProgressProcesses}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Currently working</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/contributor_dashboard/assigned-processes?overdue=true">
                    <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-red-600 group-hover:scale-110 transition-transform" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-2xl font-bold">{stats.overdueProcesses}</div>
                                    <p className="text-xs text-muted-foreground mt-1">Past due date</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </CardContent>
                    </Card>
                </Link>
            </div>

            {/* Charts & Recent Activity Row */}
            <div className="grid gap-6 lg:grid-cols-3">
                {/* Progress Overview Chart */}
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5 text-orange-600" />
                            Work Progress Overview
                        </CardTitle>
                        <CardDescription>Your task completion status</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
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
                                    className="h-2"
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
                                    className="h-2"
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
                                    className="h-2"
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
                                        className="h-2"
                                    />
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Recent/Upcoming Tasks */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Calendar className="h-5 w-5 text-orange-600" />
                                Upcoming Tasks
                            </CardTitle>
                            <CardDescription>Your next priorities</CardDescription>
                        </div>
                        {recentProcesses.length > 0 && (
                            <Link href="/contributor_dashboard/assigned-processes">
                                <Button variant="outline" size="sm" className="gap-2">
                                    View All
                                    <ArrowRight className="h-4 w-4" />
                                </Button>
                            </Link>
                        )}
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
                                        href={`/contributor_dashboard/assigned-processes?processId=${process.id}`}
                                        className="block"
                                    >
                                        <div className="p-3 rounded-lg border hover:bg-accent transition-colors cursor-pointer group">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                                                        {process.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground truncate mt-0.5">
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
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
