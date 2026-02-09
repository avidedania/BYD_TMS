"use client";

import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Briefcase } from "lucide-react";
import { ClientJobDetailsDialog } from "@/components/jobs/ClientJobDetailsDialog";

interface Job {
    id: string;
    job_name: string;
    status: string;
    start_date?: string;
    end_date?: string;
    description?: string;
}

export default function ClientJobsPage() {
    const { user, loading: authLoading } = useAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [showDetailsDialog, setShowDetailsDialog] = useState(false);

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
            case 'completed': return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300';
            case 'active': return 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300';
            case 'on_hold': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300';
            case 'cancelled': return 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300';
            default: return 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300';
        }
    };

    const handleViewDetails = (job: Job) => {
        setSelectedJob(job);
        setShowDetailsDialog(true);
    };

    return (
        <div className="flex h-screen">
            <ClientSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">My Jobs</h1>
                            <p className="text-sm text-muted-foreground">View your project status</p>
                        </div>
                        <ThemeToggle />
                    </div>
                </header>

                {/* Main Content */}
                <main className="p-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Your Jobs</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : jobs.length === 0 ? (
                                <div className="text-center py-12">
                                    <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                    <p className="text-muted-foreground">No jobs found</p>
                                </div>
                            ) : (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Job Name</TableHead>
                                                <TableHead>Description</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Start Date</TableHead>
                                                <TableHead>End Date</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {jobs.map((job) => (
                                                <TableRow key={job.id}>
                                                    <TableCell className="font-medium">{job.job_name}</TableCell>
                                                    <TableCell className="max-w-xs truncate">{job.description || '-'}</TableCell>
                                                    <TableCell>
                                                        <Badge className={getStatusColor(job.status)}>
                                                            {job.status.replace('_', ' ')}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {job.start_date ? new Date(job.start_date).toLocaleDateString() : '-'}
                                                    </TableCell>
                                                    <TableCell>
                                                        {job.end_date ? new Date(job.end_date).toLocaleDateString() : '-'}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button variant="ghost" size="sm" onClick={() => handleViewDetails(job)}>
                                                            View Details
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </main>
            </div>

            <ClientJobDetailsDialog
                open={showDetailsDialog}
                onClose={() => setShowDetailsDialog(false)}
                job={selectedJob}
            />
        </div>
    );
}
