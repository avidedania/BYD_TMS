"use client";

import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Briefcase, Building2, Calendar, Clock, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { ClientJobDetailsDialog } from "@/components/jobs/ClientJobDetailsDialog";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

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

export default function ClientJobsPage() {
    const { user, loading: authLoading } = useAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [showDetailsDialog, setShowDetailsDialog] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        if (!authLoading && user) {
            fetchJobs();
        }
    }, [user, authLoading]);

    const fetchJobs = async () => {
        if (!user) return;

        try {
            const response = await fetch(`/api/jobs?client_id=${user.id}`);
            const data = await response.json();

            if (data.success) {
                setJobs(data.data);
            }
        } catch (error) {
            console.error('Error fetching jobs:', error);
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

    const filteredJobs = jobs.filter(job => 
        job.job_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (job.job_number && job.job_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (job.description && job.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const activeJobs = filteredJobs.filter(j => j.status === 'active');
    const completedJobs = filteredJobs.filter(j => j.status === 'completed');
    const otherJobs = filteredJobs.filter(j => j.status !== 'active' && j.status !== 'completed');

    return (
        <div className="flex h-screen">
            <ClientSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-3xl font-bold">My Projects</h1>
                            <p className="text-sm text-muted-foreground mt-1">
                                View and track all your projects ({jobs.length} total)
                            </p>
                        </div>
                        <ThemeToggle />
                    </div>
                </header>

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto bg-muted/20">
                    <div className="p-6 max-w-7xl mx-auto space-y-6">
                        {/* Search */}
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search projects by name, number, or description..."
                                className="pl-10 h-12"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {/* Summary Stats */}
                        <div className="grid grid-cols-3 gap-4">
                            <Card className="p-4 border-2 border-blue-200 dark:border-blue-800">
                                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-1">
                                    {activeJobs.length}
                                </div>
                                <div className="text-sm font-medium text-muted-foreground">Active Projects</div>
                            </Card>
                            <Card className="p-4 border-2 border-green-200 dark:border-green-800">
                                <div className="text-2xl font-bold text-green-600 dark:text-green-400 mb-1">
                                    {completedJobs.length}
                                </div>
                                <div className="text-sm font-medium text-muted-foreground">Completed</div>
                            </Card>
                            <Card className="p-4 border-2">
                                <div className="text-2xl font-bold mb-1">
                                    {filteredJobs.length}
                                </div>
                                <div className="text-sm font-medium text-muted-foreground">Total Projects</div>
                            </Card>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                            </div>
                        ) : filteredJobs.length === 0 ? (
                            <div className="text-center py-16">
                                <Briefcase className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                                <p className="text-lg font-medium text-muted-foreground mb-2">No projects found</p>
                                <p className="text-sm text-muted-foreground">
                                    {searchQuery ? "Try adjusting your search" : "You don't have any projects yet"}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Active Jobs - Most Prominent */}
                                {activeJobs.length > 0 && (
                                    <div>
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="h-1 w-8 bg-blue-600 rounded"></div>
                                            <h2 className="text-xl font-bold">Active Projects</h2>
                                            <Badge variant="outline" className="ml-2">{activeJobs.length}</Badge>
                                        </div>
                                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                            {activeJobs.map((job) => (
                                                <Card
                                                    key={job.id}
                                                    className="border-2 hover:border-primary/50 hover:shadow-lg cursor-pointer transition-all bg-card group"
                                                    onClick={() => {
                                                        setSelectedJob(job);
                                                        setShowDetailsDialog(true);
                                                    }}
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

                                                            {/* Dates - Prominent */}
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

                                                            {/* View Details */}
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
                                )}

                                {/* Completed Jobs */}
                                {completedJobs.length > 0 && (
                                    <div>
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="h-1 w-8 bg-green-600 rounded"></div>
                                            <h2 className="text-xl font-bold">Completed Projects</h2>
                                            <Badge variant="outline" className="ml-2">{completedJobs.length}</Badge>
                                        </div>
                                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                            {completedJobs.map((job) => (
                                                <Card
                                                    key={job.id}
                                                    className="border-2 border-muted bg-muted/30 hover:border-primary/30 hover:shadow-md cursor-pointer transition-all group"
                                                    onClick={() => {
                                                        setSelectedJob(job);
                                                        setShowDetailsDialog(true);
                                                    }}
                                                >
                                                    <CardContent className="p-6">
                                                        <div className="space-y-3">
                                                            <div className="flex items-start justify-between gap-3">
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2 mb-2">
                                                                        <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                                                                        <h3 className="text-base font-bold text-foreground truncate line-through opacity-70">
                                                                            {job.job_name}
                                                                        </h3>
                                                                    </div>
                                                                    {job.job_number && (
                                                                        <p className="text-xs font-mono text-muted-foreground">{job.job_number}</p>
                                                                    )}
                                                                </div>
                                                                <Badge variant="outline" className={getStatusColor(job.status)}>
                                                                    Completed
                                                                </Badge>
                                                            </div>
                                                            <Button 
                                                                variant="ghost" 
                                                                size="sm"
                                                                className="w-full"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedJob(job);
                                                                    setShowDetailsDialog(true);
                                                                }}
                                                            >
                                                                View Details
                                                            </Button>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Other Status Jobs */}
                                {otherJobs.length > 0 && (
                                    <div>
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="h-1 w-8 bg-muted-foreground rounded"></div>
                                            <h2 className="text-xl font-bold">Other Projects</h2>
                                            <Badge variant="outline" className="ml-2">{otherJobs.length}</Badge>
                                        </div>
                                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                            {otherJobs.map((job) => (
                                                <Card
                                                    key={job.id}
                                                    className="border-2 hover:border-primary/30 hover:shadow-md cursor-pointer transition-all group"
                                                    onClick={() => {
                                                        setSelectedJob(job);
                                                        setShowDetailsDialog(true);
                                                    }}
                                                >
                                                    <CardContent className="p-6">
                                                        <div className="space-y-3">
                                                            <div className="flex items-start justify-between gap-3">
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2 mb-2">
                                                                        <Building2 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                                                                        <h3 className="text-base font-bold text-foreground truncate">
                                                                            {job.job_name}
                                                                        </h3>
                                                                    </div>
                                                                    {job.job_number && (
                                                                        <p className="text-xs font-mono text-muted-foreground">{job.job_number}</p>
                                                                    )}
                                                                </div>
                                                                <Badge variant="outline" className={getStatusColor(job.status)}>
                                                                    {job.status.replace('_', ' ')}
                                                                </Badge>
                                                            </div>
                                                            <Button 
                                                                variant="ghost" 
                                                                size="sm"
                                                                className="w-full"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedJob(job);
                                                                    setShowDetailsDialog(true);
                                                                }}
                                                            >
                                                                View Details
                                                            </Button>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <ClientJobDetailsDialog
                open={showDetailsDialog}
                onClose={() => {
                    setShowDetailsDialog(false);
                    setSelectedJob(null);
                }}
                job={selectedJob}
            />
        </div>
    );
}
