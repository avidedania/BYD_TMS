"use client";

import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Briefcase, CheckCircle, Clock, TrendingUp, Building2, Calendar, ArrowRight, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ClientJobDetailsDialog } from "@/components/jobs/ClientJobDetailsDialog";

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

export default function ClientDashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const [stats, setStats] = useState({
        myJobs: 0,
        activeJobs: 0,
        completedJobs: 0,
        totalHours: 0,
    });
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [showDetailsDialog, setShowDetailsDialog] = useState(false);

    useEffect(() => {
        if (!authLoading && user) {
            fetchData();
        }
    }, [user, authLoading]);

    const fetchData = async () => {
        if (!user) return;

        try {
            const [jobsRes, timeRes] = await Promise.all([
                fetch(`/api/jobs?client_id=${user.id}`),
                fetch(`/api/time-entries/by-process?client_id=${user.id}`)
            ]);

            const jobsData = await jobsRes.json();
            const timeData = await timeRes.json();

            if (jobsData.success) {
                const jobsList = jobsData.data || [];
                setJobs(jobsList);
                setStats({
                    myJobs: jobsList.length,
                    activeJobs: jobsList.filter((j: any) => j.status === 'active').length,
                    completedJobs: jobsList.filter((j: any) => j.status === 'completed').length,
                    totalHours: timeData.success
                        ? timeData.data.reduce((sum: number, group: any) =>
                            sum + parseFloat(group.total_hours), 0)
                        : 0,
                });
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800';
            case 'active': return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800';
            case 'on_hold': return 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-800';
            case 'cancelled': return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800';
            default: return 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-800/50 dark:text-gray-400 dark:border-gray-700';
        }
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return "Not set";
        return new Date(dateString).toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric' 
        });
    };

    // Get active jobs for prominent display
    const activeJobs = jobs.filter(j => j.status === 'active').slice(0, 3);

    return (
        <div className="flex h-screen">
            <ClientSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <DashboardHeader
                    title="Client Dashboard"
                    description="Track your projects and progress"
                />

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto bg-muted/20">
                    <div className="p-6 max-w-7xl mx-auto space-y-6">
                        {/* Stats Grid - Clickable Cards */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <Link href="/client_dashboard/jobs">
                                <Card className="p-4 border-2 shadow-sm hover:shadow-lg hover:border-primary/50 cursor-pointer transition-all group">
                                    <div className="flex items-center justify-between mb-2">
                                        <Briefcase className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                                        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                    <div className="text-3xl font-bold mb-1">{loading ? '...' : stats.myJobs}</div>
                                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                        Total Projects
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Click to view all projects
                                    </p>
                                </Card>
                            </Link>

                            <Link href="/client_dashboard/jobs">
                                <Card className="p-4 border-2 border-blue-200 dark:border-blue-800 shadow-sm hover:shadow-lg hover:border-blue-400 cursor-pointer transition-all group">
                                    <div className="flex items-center justify-between mb-2">
                                        <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform" />
                                        <ArrowRight className="h-4 w-4 text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                    <div className="text-3xl font-bold mb-1 text-blue-600 dark:text-blue-400">
                                        {loading ? '...' : stats.activeJobs}
                                    </div>
                                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                        Active Projects
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Currently in progress
                                    </p>
                                </Card>
                            </Link>

                            <Link href="/client_dashboard/jobs">
                                <Card className="p-4 border-2 border-green-200 dark:border-green-800 shadow-sm hover:shadow-lg hover:border-green-400 cursor-pointer transition-all group">
                                    <div className="flex items-center justify-between mb-2">
                                        <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform" />
                                        <ArrowRight className="h-4 w-4 text-green-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                    <div className="text-3xl font-bold mb-1 text-green-600 dark:text-green-400">
                                        {loading ? '...' : stats.completedJobs}
                                    </div>
                                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                        Completed Projects
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Finished projects
                                    </p>
                                </Card>
                            </Link>

                            <Card className="p-4 border-2 border-purple-200 dark:border-purple-800 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                </div>
                                <div className="text-3xl font-bold mb-1 text-purple-600 dark:text-purple-400">
                                    {loading ? '...' : Math.round(stats.totalHours)}h
                                </div>
                                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                    Total Hours
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Time logged across all projects
                                </p>
                            </Card>
                        </div>

                        {/* Active Jobs - Most Prominent Section */}
                        {activeJobs.length > 0 ? (
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h2 className="text-2xl font-bold flex items-center gap-3">
                                            <div className="h-1 w-12 bg-blue-600 rounded"></div>
                                            Active Projects
                                        </h2>
                                        <p className="text-sm text-muted-foreground mt-1 ml-16">
                                            {stats.activeJobs} project{stats.activeJobs !== 1 ? 's' : ''} currently in progress
                                        </p>
                                    </div>
                                    <Link href="/client_dashboard/jobs">
                                        <Button variant="outline" size="sm">
                                            View All Projects
                                            <ArrowRight className="h-4 w-4 ml-2" />
                                        </Button>
                                    </Link>
                                </div>
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    {activeJobs.map((job) => (
                                        <Card
                                            key={job.id}
                                            onClick={() => {
                                                setSelectedJob(job);
                                                setShowDetailsDialog(true);
                                            }}
                                            className="border-2 hover:border-primary/50 hover:shadow-lg cursor-pointer transition-all bg-card group"
                                        >
                                            <CardContent className="p-6">
                                                <div className="space-y-4">
                                                    {/* Job Header */}
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <Building2 className="h-5 w-5 text-primary flex-shrink-0" />
                                                                <h3 className="text-lg font-bold text-foreground truncate group-hover:text-primary transition-colors">
                                                                    {job.job_name}
                                                                </h3>
                                                            </div>
                                                            {job.job_number && (
                                                                <p className="text-xs font-mono text-muted-foreground mb-2 bg-muted px-2 py-1 rounded inline-block">
                                                                    {job.job_number}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <Badge 
                                                            variant="outline" 
                                                            className={`text-xs font-medium capitalize flex-shrink-0 ${getStatusColor(job.status)}`}
                                                        >
                                                            {job.status.replace('_', ' ')}
                                                        </Badge>
                                                    </div>

                                                    {/* Description */}
                                                    {job.description && (
                                                        <p className="text-sm text-muted-foreground line-clamp-2">
                                                            {job.description}
                                                        </p>
                                                    )}

                                                    {/* Dates - More Prominent */}
                                                    <div className="space-y-2 pt-3 border-t">
                                                        <div className="flex items-center gap-3 text-sm">
                                                            <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                            <div className="flex-1 min-w-0">
                                                                <span className="text-xs text-muted-foreground block mb-0.5">Start Date</span>
                                                                <span className="font-semibold text-foreground">{formatDate(job.start_date)}</span>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3 text-sm">
                                                            <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                            <div className="flex-1 min-w-0">
                                                                <span className="text-xs text-muted-foreground block mb-0.5">End Date</span>
                                                                <span className="font-semibold text-foreground">{formatDate(job.end_date)}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* View Details Button */}
                                                    <Button 
                                                        variant="outline" 
                                                        className="w-full mt-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedJob(job);
                                                            setShowDetailsDialog(true);
                                                        }}
                                                    >
                                                        View Full Details
                                                        <ArrowRight className="h-4 w-4 ml-2" />
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <Card className="border-2 border-dashed">
                                <CardContent className="p-12 text-center">
                                    <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                    <h3 className="text-lg font-semibold mb-2">No Active Projects</h3>
                                    <p className="text-sm text-muted-foreground">
                                        You don't have any active projects at the moment.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {/* Quick Actions */}
                        <div className="grid md:grid-cols-2 gap-4">
                            <Card className="border-2">
                                <CardHeader>
                                    <CardTitle className="text-lg">Quick Actions</CardTitle>
                                    <CardDescription>Common tasks and shortcuts</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <Link href="/client_dashboard/jobs">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <Briefcase className="h-5 w-5 mr-3" />
                                            <div className="text-left flex-1">
                                                <div className="font-medium">View All Projects</div>
                                                <div className="text-xs text-muted-foreground">See complete project list ({jobs.length} projects)</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                    <Link href="/client_dashboard/time-reports">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <Clock className="h-5 w-5 mr-3" />
                                            <div className="text-left flex-1">
                                                <div className="font-medium">Time Reports</div>
                                                <div className="text-xs text-muted-foreground">View time by process</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                </CardContent>
                            </Card>

                            {/* Summary Info */}
                            <Card className="border-2 bg-muted/30">
                                <CardHeader>
                                    <CardTitle className="text-lg">Project Summary</CardTitle>
                                    <CardDescription>Overview of your projects</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="flex items-center justify-between p-3 bg-background rounded-lg border">
                                        <span className="text-sm font-medium">Total Projects</span>
                                        <span className="text-xl font-bold">{stats.myJobs}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                                        <span className="text-sm font-medium">Active Now</span>
                                        <span className="text-xl font-bold text-blue-600 dark:text-blue-400">{stats.activeJobs}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                                        <span className="text-sm font-medium">Completed</span>
                                        <span className="text-xl font-bold text-green-600 dark:text-green-400">{stats.completedJobs}</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Quick Actions */}
                        <div className="grid md:grid-cols-2 gap-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Quick Actions</CardTitle>
                                    <CardDescription>Common tasks and shortcuts</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <Link href="/client_dashboard/jobs">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <Briefcase className="h-5 w-5 mr-3" />
                                            <div className="text-left flex-1">
                                                <div className="font-medium">View All Projects</div>
                                                <div className="text-xs text-muted-foreground">See complete project list</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                    <Link href="/client_dashboard/time-reports">
                                        <Button variant="outline" className="w-full justify-start h-auto py-3">
                                            <Clock className="h-5 w-5 mr-3" />
                                            <div className="text-left flex-1">
                                                <div className="font-medium">Time Reports</div>
                                                <div className="text-xs text-muted-foreground">View time by process</div>
                                            </div>
                                            <ArrowRight className="h-4 w-4 ml-auto" />
                                        </Button>
                                    </Link>
                                </CardContent>
                            </Card>

                            {/* Summary Info */}
                            <Card>
                                <CardHeader>
                                    <CardTitle>Project Summary</CardTitle>
                                    <CardDescription>Overview of your projects</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                                        <span className="text-sm font-medium">Total Projects</span>
                                        <span className="text-lg font-bold">{stats.myJobs}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                        <span className="text-sm font-medium">Active Now</span>
                                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">{stats.activeJobs}</span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                                        <span className="text-sm font-medium">Completed</span>
                                        <span className="text-lg font-bold text-green-600 dark:text-green-400">{stats.completedJobs}</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>

            {/* Job Details Dialog */}
            {selectedJob && (
                <ClientJobDetailsDialog
                    open={showDetailsDialog}
                    onClose={() => {
                        setShowDetailsDialog(false);
                        setSelectedJob(null);
                    }}
                    job={selectedJob}
                />
            )}
        </div>
    );
}
