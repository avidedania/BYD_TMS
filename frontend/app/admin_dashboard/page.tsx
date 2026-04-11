"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { debounce } from "lodash";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Briefcase, CheckSquare, Clock, BookOpen, ArrowRight, Calendar, User, FileText, Plus, AlertTriangle } from "lucide-react";
import { ActivityLogItem } from "@/components/activity/ActivityLogItem";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { WorkflowGuide } from "@/components/shared/WorkflowGuide";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProcessDetailsDialog } from "@/components/processes/ProcessDetailsDialog";
import { useJobProcessesRealtime, useAssignmentsRealtime } from "@/hooks/use-realtime-subscription";
import { getJobProcessDisplayName } from "@/lib/process-display";



export default function AdminDashboardPage() {
    const [recentLogs, setRecentLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showWorkflowGuide, setShowWorkflowGuide] = useState(false);
    const [activeProcesses, setActiveProcesses] = useState<any[]>([]);
    const [loadingProcesses, setLoadingProcesses] = useState(true);
    const [selectedProcess, setSelectedProcess] = useState<any>(null);
    const [isProcessDetailsOpen, setIsProcessDetailsOpen] = useState(false);
    const [stats, setStats] = useState({
        employees: 0,
        clients: 0,
        activeJobs: 0,
        pendingProcesses: 0,
    });

    useEffect(() => {
        // Load all data in parallel for better performance
        Promise.all([fetchRecentActivity(), fetchStats(), fetchActiveProcesses()]);
    }, []);

    // Debounced realtime refresh — prevents firing 3 API calls per DB event
    const debouncedRefreshRef = useRef(
        debounce(() => {
            console.log('Realtime update - refreshing admin dashboard');
            fetchStats();
            fetchActiveProcesses();
            fetchRecentActivity();
        }, 2000)
    );

    // Subscribe to real-time updates
    useJobProcessesRealtime(() => debouncedRefreshRef.current(), true);
    useAssignmentsRealtime(() => debouncedRefreshRef.current(), true);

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

    const fetchActiveProcesses = async () => {
        setLoadingProcesses(true);
        try {
            // Fetch recent processes
            const response = await fetch('/api/job-processes?limit=10');
            const data = await response.json();
            if (data.success) {
                // Filter for active/pending ones if API returns all
                // The API /api/job-processes returns everything by default or filtered by query params.
                // Let's filter client-side for "Active" if needed or assume API returns relevant ones.
                // For "Pending Processes" widget, we probably want those that are not completed.
                const processes = data.data || [];
                const active = processes.filter((p: any) => p.status !== 'completed');
                setActiveProcesses(active.slice(0, 5));
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
        } finally {
            setLoadingProcesses(false);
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
            title: "Total Contributors",
            value: stats.employees.toString(),
            icon: Users,
            description: "Active contributors",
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
            title: "Active Processes",
            value: stats.pendingProcesses.toString(),
            icon: CheckSquare,
            description: "To be completed",
            href: "/admin_dashboard/processes",
            color: "text-orange-600",
        },
    ];

    const handleProcessClick = (process: any) => {
        setSelectedProcess(process);
        setIsProcessDetailsOpen(true);
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return "No due date";
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const unassignedCount = activeProcesses.filter(
        (p) => !p.assignments || p.assignments.length === 0
    ).length;

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Header with Title, Date, and Create Job Button */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold">Admin Dashboard</h1>
                    <p className="text-sm text-muted-foreground">
                        {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                </div>
                <Link href="/admin_dashboard/jobs">
                    <Button className="gap-2">
                        <Plus className="h-4 w-4" />
                        Create Job
                    </Button>
                </Link>
            </div>

            {/* Stats Grid - Clickable Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statsCards.map((stat) => (
                    <Link key={stat.title} href={stat.href}>
                        <Card className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 group hover:bg-gradient-to-br from-blue-50/40 to-transparent dark:from-blue-950/20">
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
                {/* Left Column - Active Processes & Recent Activity */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Active Processes Widget */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <CheckSquare className="h-5 w-5 text-orange-600" />
                                    Active Processes
                                </CardTitle>
                                <CardDescription>
                                    {activeProcesses.length > 0
                                        ? `Manage ongoing processes`
                                        : "No active processes"}
                                </CardDescription>
                            </div>
                            <Link href="/admin_dashboard/assignments">
                                <Button variant="outline" size="sm" className="gap-2">
                                    View All
                                    <ArrowRight className="h-4 w-4" />
                                </Button>
                            </Link>
                        </CardHeader>
                        <CardContent>
                            {loadingProcesses ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    <Clock className="h-12 w-12 mx-auto mb-2 opacity-50 animate-spin" />
                                    <p>Loading processes...</p>
                                </div>
                            ) : activeProcesses.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    <CheckSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                    <p>No active processes</p>
                                </div>
                            ) : (
                                <div className="space-y-3 overflow-x-auto -mx-4 sm:mx-0">
                                    <Table className="min-w-[600px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Process</TableHead>
                                                <TableHead>Job / Client</TableHead>
                                                <TableHead>Assigned To</TableHead>
                                                <TableHead>Due Date</TableHead>
                                                <TableHead>Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {activeProcesses.map((process) => (
                                                <TableRow
                                                    key={process.id}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => handleProcessClick(process)}
                                                >
                                                    <TableCell className="font-medium">
                                                        {getJobProcessDisplayName(process.process?.name || 'Process', {
                                                            isRevision: process.is_revision,
                                                            revisionNumber: process.revision_number
                                                        })}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-sm">
                                                            <div className="font-medium">{process.job?.job_name}</div>
                                                            <div className="text-muted-foreground text-xs">
                                                                {process.job?.client?.company_name}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-wrap gap-1">
                                                            {process.assignments?.map((assignment: any, idx: number) => (
                                                                <Badge key={idx} variant="outline" className="text-xs">
                                                                    {assignment.contributor?.full_name}
                                                                </Badge>
                                                            ))}
                                                            {(!process.assignments || process.assignments.length === 0) && (
                                                                <span className="text-muted-foreground text-sm">Unassigned</span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1 text-sm">
                                                            <Calendar className="h-3 w-3 text-muted-foreground" />
                                                            {formatDate(process.due_date)}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={process.status === 'completed' ? 'default' : 'secondary'}>
                                                            {process.status?.replace(/_/g, ' ') || 'Pending'}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Unassigned Processes Warning */}
                    {unassignedCount > 0 && !loadingProcesses && (
                        <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950 px-4 py-2 text-sm text-amber-800 dark:text-amber-200">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>{unassignedCount} process{unassignedCount > 1 ? 'es' : ''} unassigned — </span>
                            <Link href="/admin_dashboard/assignments" className="underline font-medium hover:no-underline">
                                assign now
                            </Link>
                        </div>
                    )}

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
                                    className="flex items-center gap-3 p-3 rounded-lg border border-blue-100 dark:border-blue-900/50 bg-gradient-to-r from-blue-50/50 to-transparent dark:from-blue-950/20 hover:from-blue-100/50 dark:hover:from-blue-900/40 transition-colors"
                                >
                                    <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Manage Contributors</p>
                                        <p className="text-xs text-muted-foreground">Add or edit contributors</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/clients"
                                    className="flex items-center gap-3 p-3 rounded-lg border border-green-100 dark:border-green-900/50 bg-gradient-to-r from-green-50/50 to-transparent dark:from-green-950/20 hover:from-green-100/50 dark:hover:from-green-900/40 transition-colors"
                                >
                                    <Briefcase className="h-5 w-5 text-green-600 dark:text-green-400" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Manage Clients</p>
                                        <p className="text-xs text-muted-foreground">Add or edit clients</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/jobs"
                                    className="flex items-center gap-3 p-3 rounded-lg border border-purple-100 dark:border-purple-900/50 bg-gradient-to-r from-purple-50/50 to-transparent dark:from-purple-950/20 hover:from-purple-100/50 dark:hover:from-purple-900/40 transition-colors"
                                >
                                    <Briefcase className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Create Job</p>
                                        <p className="text-xs text-muted-foreground">Start a new job</p>
                                    </div>
                                </Link>
                                <Link
                                    href="/admin_dashboard/time-tracking"
                                    className="flex items-center gap-3 p-3 rounded-lg border border-orange-100 dark:border-orange-900/50 bg-gradient-to-r from-orange-50/50 to-transparent dark:from-orange-950/20 hover:from-orange-100/50 dark:hover:from-orange-900/40 transition-colors"
                                >
                                    <Clock className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">Time Tracking</p>
                                        <p className="text-xs text-muted-foreground">View time entries & reports</p>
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

            {/* Process Details Dialog */}
            {selectedProcess && (
                <ProcessDetailsDialog
                    open={isProcessDetailsOpen}
                    onClose={() => {
                        setIsProcessDetailsOpen(false);
                        setSelectedProcess(null);
                    }}
                    process={selectedProcess}
                    onUpdate={() => {
                        fetchActiveProcesses();
                        fetchStats();
                    }}
                />
            )}
        </div>
    );
}
