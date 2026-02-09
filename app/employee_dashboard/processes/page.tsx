"use client";

import { EmployeeSidebar } from "@/components/layout/EmployeeSidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Loader2, Workflow, Briefcase, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { JobDetailsDialog } from "@/components/jobs/JobDetailsDialog";

interface JobProcess {
    id: string;
    status: string;
    job_id: string;
    job: {
        id: string;
        job_name: string;
    };
    process_lookup: {
        name: string;
        sequence_number: number;
    };
    tasks: {
        id: string;
        status: string;
        task_assignments: {
            employee_id: string;
        }[];
    }[];
}

export default function EmployeeProcessesPage() {
    const { user } = useAuth();
    const [processes, setProcesses] = useState<JobProcess[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<any | null>(null);
    const [showDetailsDialog, setShowDetailsDialog] = useState(false);

    useEffect(() => {
        if (user) {
            fetchProcesses();
        }
    }, [user]);

    const fetchProcesses = async () => {
        if (!user) return;
        try {
            const response = await fetch(`/api/job-processes?employee_id=${user.id}`);
            const data = await response.json();

            if (data.success) {
                setProcesses(data.data);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300';
            case 'in_progress': return 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300';
            case 'submitted_to_client': return 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300';
            case 'submitted_to_admin': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300';
            case 'revision_requested': return 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300';
            default: return 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300';
        }
    };

    const handleViewDetails = (jobProcess: JobProcess) => {
        // Open Job Dialog
        setSelectedJob(jobProcess.job);
        setShowDetailsDialog(true);
    };

    return (
        <div className="flex h-screen">
            <EmployeeSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">Assigned Workflows</h1>
                            <p className="text-sm text-muted-foreground">Processes you are contributing to</p>
                        </div>
                        <ThemeToggle />
                    </div>
                </header>

                {/* Main Content */}
                <main className="p-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Active Processes</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : processes.length === 0 ? (
                                <div className="text-center py-12">
                                    <Workflow className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                    <p className="text-muted-foreground">No assigned active processes</p>
                                </div>
                            ) : (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Process Name</TableHead>
                                                <TableHead>Job</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Tasks (Mine/Total)</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {processes.map((process) => {
                                                const totalTasks = process.tasks?.length || 0;
                                                const myTasks = process.tasks?.filter((t) =>
                                                    t.task_assignments?.some((ta) => ta.employee_id === user.id)
                                                ).length || 0;

                                                return (
                                                    <TableRow key={process.id}>
                                                        <TableCell className="font-medium flex items-center gap-2">
                                                            <Workflow className="h-4 w-4 text-muted-foreground" />
                                                            {process.process_lookup.name}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2">
                                                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                                                {process.job.job_name}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge className={getStatusColor(process.status)}>
                                                                {process.status.replace(/_/g, ' ')}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                                <CheckCircle2 className="h-4 w-4" />
                                                                {myTasks} / {totalTasks}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <Button variant="ghost" size="sm" onClick={() => handleViewDetails(process)}>
                                                                View Details
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </main>
            </div>

            <JobDetailsDialog
                open={showDetailsDialog}
                onClose={() => setShowDetailsDialog(false)}
                job={selectedJob}
            />
        </div>
    );
}
