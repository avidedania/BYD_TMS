"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AddEditJobDialog } from "@/components/jobs/AddEditJobDialog";
import { CreateJobStepperDialog } from "@/components/jobs/CreateJobStepperDialog";
import { JobDetailsDialog } from "@/components/jobs/JobDetailsDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import { Pencil, Trash2, Plus, Search, Loader2, Briefcase, Download, UserPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { ExportButton } from "@/components/export/ExportButton";
import { Progress } from "@/components/ui/progress";
import { debounce } from "lodash";
import { getJobStatusBadgeVariant, getPriorityBadgeVariant, formatStatusLabel } from "@/lib/status-utils";

interface Job {
    id: string;
    job_name: string;
    job_number?: string;
    client: { full_name: string; company_name: string };
    status: string;
    priority?: string;
    start_date?: string;
    end_date?: string;
    created_at: string;
    client_id: string;
    completion_percent?: number | null;
    cta?: string | null;
    mandates?: string | null;
}


interface Client {
    id: string;
    full_name: string;
    company_name?: string;
}

export default function JobsPage() {
    const { toast } = useToast();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [clientFilter, setClientFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const PAGE_SIZE = 25;

    const [isCreateStepperOpen, setIsCreateStepperOpen] = useState(false);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);

    const fetchClients = async () => {
        try {
            const response = await fetch("/api/clients");
            if (!response.ok) {
                throw new Error(`API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            if (data.success) {
                setClients(data.data || []);
            } else {
                console.error("Failed to fetch clients:", data.error);
                toast({
                    title: "Error",
                    description: data.error || "Failed to load clients",
                    variant: "destructive",
                });
            }
        } catch (error: any) {
            console.error("Failed to fetch clients:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to load clients",
                variant: "destructive",
            });
        }
    };

    const fetchJobs = async (page: number = 1) => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.append("search", search);
            if (statusFilter !== "all") params.append("status", statusFilter);
            if (priorityFilter !== "all") params.append("priority", priorityFilter);
            if (clientFilter !== "all") params.append("client_id", clientFilter);
            params.append("limit", PAGE_SIZE.toString());
            params.append("page", page.toString());

            const response = await fetch(`/api/jobs?${params.toString()}`);
            if (!response.ok) {
                throw new Error(`API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            if (data.success) {
                setJobs(data.data || []);
                setTotalCount(data.total || 0);
                setCurrentPage(page);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch jobs",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    // Create debounced fetch that resets to page 1 when search/filters change
    const debouncedFetchRef = useRef(
        debounce((page: number) => {
            fetchJobs(page);
        }, 300)
    );

    useEffect(() => {
        fetchClients();
    }, []);

    useEffect(() => {
        // Reset to page 1 when filters change, then debounce the fetch
        setCurrentPage(1);
        debouncedFetchRef.current(1);
    }, [search, statusFilter, priorityFilter, clientFilter]);

    const handleDelete = async (jobId: string) => {
        try {
            const response = await fetch(`/api/jobs/${jobId}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error);
            }

            toast({
                title: "Success",
                description: "Job deleted successfully",
            });

            fetchJobs(currentPage);
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to delete job",
                variant: "destructive",
            });
        }
    };

    return (
        <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <h1 className="text-2xl sm:text-3xl font-bold">Jobs</h1>
                    <p className="text-muted-foreground">Manage jobs and projects</p>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button variant="outline" asChild>
                        <Link href="/admin_dashboard/assignments">
                            <UserPlus className="mr-2 h-4 w-4" />
                            Assign process
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/admin_dashboard/bulk-download">
                            <Download className="mr-2 h-4 w-4" />
                            Bulk download attachments
                        </Link>
                    </Button>
                    <ExportButton data={jobs} entityType="jobs" />
                    <Button onClick={() => setIsCreateStepperOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Job
                    </Button>
                </div>
            </div>

            <CreateJobStepperDialog
                open={isCreateStepperOpen}
                onClose={() => setIsCreateStepperOpen(false)}
                onSuccess={() => {
                    setIsCreateStepperOpen(false);
                    fetchJobs();
                }}
                variant="card"
            />

            {!isCreateStepperOpen && (
            <Card>
                <CardHeader>
                    <CardTitle>Job List</CardTitle>
                    <CardDescription>Search and filter jobs</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap gap-3 sm:gap-4 mb-6">
                        <div className="flex-1 min-w-[200px] relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by job name..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-10"
                            />
                        </div>

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-full sm:w-[180px]">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="on_hold">On Hold</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                            <SelectTrigger className="w-full sm:w-[180px]">
                                <SelectValue placeholder="Priority" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priority</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={clientFilter} onValueChange={setClientFilter}>
                            <SelectTrigger className="w-full sm:w-[180px]">
                                <SelectValue placeholder="Client" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Clients</SelectItem>
                                {clients.map((client) => (
                                    <SelectItem key={client.id} value={client.id}>
                                        {client.company_name || client.full_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {(search || statusFilter !== "all" || priorityFilter !== "all" || clientFilter !== "all") && (
                            <Button variant="ghost" size="sm" onClick={() => {
                                setSearch("");
                                setStatusFilter("all");
                                setPriorityFilter("all");
                                setClientFilter("all");
                            }} className="h-10 px-3">
                                Clear
                            </Button>
                        )}
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : jobs.length === 0 ? (
                        <div className="text-center py-12">
                            <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                            <p className="text-muted-foreground">No jobs found</p>
                            <Button variant="outline" className="mt-4" onClick={() => setIsCreateStepperOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Create First Job
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="min-w-0 overflow-x-auto rounded-md border">
                                <Table className="w-full min-w-0 table-fixed">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[10%] min-w-0 px-2 py-3 text-left">Job Number</TableHead>
                                            <TableHead className="w-[20%] min-w-0 px-2 py-3 text-left">Job Name</TableHead>
                                            <TableHead className="w-[17%] min-w-0 px-2 py-3 text-left">Client</TableHead>
                                            <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">Status</TableHead>
                                            <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">Priority</TableHead>
                                            <TableHead className="w-[11%] min-w-0 px-1 py-3 text-left whitespace-nowrap">% Done</TableHead>
                                            <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">Start</TableHead>
                                            <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">End</TableHead>
                                            <TableHead className="w-[10%] min-w-0 px-1 py-3 text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {jobs.map((job) => (
                                            <TableRow
                                                key={job.id}
                                                className="cursor-pointer hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
                                                onClick={() => {
                                                    setSelectedJob(job);
                                                    setIsDetailsOpen(true);
                                                }}
                                            >
                                            <TableCell className="px-2 py-2 align-middle font-mono text-xs sm:text-sm whitespace-nowrap">
                                                {job.job_number || "-"}
                                            </TableCell>
                                            <TableCell className="max-w-0 px-2 py-2 align-middle font-medium" title={job.job_name}>
                                                <span className="line-clamp-2 break-words sm:truncate sm:whitespace-nowrap">{job.job_name}</span>
                                            </TableCell>
                                                <TableCell className="max-w-0 px-2 py-2 align-middle" title={job.client?.company_name}>
                                                    <span className="line-clamp-2 break-words text-sm sm:truncate sm:whitespace-nowrap">{job.client?.company_name || "-"}</span>
                                                </TableCell>
                                                <TableCell className="px-1 py-2 align-middle">
                                                    <Badge variant={getJobStatusBadgeVariant(job.status)} className="max-w-full truncate text-[10px] capitalize sm:text-xs">
                                                        {formatStatusLabel(job.status)}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="px-1 py-2 align-middle">
                                                    {job.priority ? (
                                                        <Badge variant={getPriorityBadgeVariant(job.priority)} className="max-w-full truncate text-[10px] sm:text-xs">
                                                            {formatStatusLabel(job.priority)}
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-muted-foreground">-</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-1 py-2 align-middle">
                                                    {job.completion_percent != null ? (
                                                        <div className="flex min-w-0 items-center gap-1">
                                                            <Progress value={job.completion_percent} className="h-1.5 w-8 flex-shrink-0 sm:w-12" />
                                                            <span className="text-xs font-medium tabular-nums sm:text-sm">{job.completion_percent}%</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">-</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-1 py-2 align-middle text-xs sm:text-sm whitespace-nowrap">{job.start_date ? new Date(job.start_date).toLocaleDateString() : "-"}</TableCell>
                                                <TableCell className="px-1 py-2 align-middle text-xs sm:text-sm whitespace-nowrap">{job.end_date ? new Date(job.end_date).toLocaleDateString() : "-"}</TableCell>
                                                <TableCell className="px-1 py-2 text-right align-middle">
                                                    <div className="flex justify-end gap-0.5 sm:gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedJob(job);
                                                                setIsEditDialogOpen(true);
                                                            }}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedJob(job);
                                                                setIsDeleteDialogOpen(true);
                                                            }}
                                                        >
                                                            <Trash2 className="h-4 w-4 text-red-500" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination Controls */}
                            <div className="flex items-center justify-end gap-4">
                                <div className="text-sm text-muted-foreground">
                                    Page {currentPage} of {Math.ceil(totalCount / PAGE_SIZE)} • {totalCount} total jobs
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fetchJobs(currentPage - 1)}
                                        disabled={currentPage === 1 || loading}
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fetchJobs(currentPage + 1)}
                                        disabled={currentPage >= Math.ceil(totalCount / PAGE_SIZE) || loading}
                                    >
                                        Next
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
            )}

            <AddEditJobDialog
                open={isEditDialogOpen}
                onClose={() => {
                    setIsEditDialogOpen(false);
                    setSelectedJob(null);
                }}
                job={selectedJob}
                onSuccess={fetchJobs}
            />

            <JobDetailsDialog
                open={isDetailsOpen}
                onClose={() => {
                    setIsDetailsOpen(false);
                    setSelectedJob(null);
                }}
                job={selectedJob}
            />

            <DeleteConfirmDialog
                open={isDeleteDialogOpen}
                onClose={() => {
                    setIsDeleteDialogOpen(false);
                    setSelectedJob(null);
                }}
                onConfirm={async () => {
                    if (selectedJob) {
                        await handleDelete(selectedJob.id);
                    }
                }}
                title="Delete Job?"
                message="Are you sure you want to delete this job? All associated tasks will also be deleted."
                itemName={selectedJob?.job_name}
            />
        </div>
    );
}
