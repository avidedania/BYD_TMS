"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import {
    Briefcase,
    Users,
    Plus,
    Pencil,
    Trash2,
    Search,
    Loader2,
    Edit,
    MessageSquare,
    History,
    CheckSquare,
    User,
} from "lucide-react";
import { AddEditJobDialog } from "@/components/jobs/AddEditJobDialog";
import { CreateJobStepperDialog } from "@/components/jobs/CreateJobStepperDialog";
import { JobDetailsDialog } from "@/components/jobs/JobDetailsDialog";
import { AddEditProcessDialog } from "@/components/admin/AddEditProcessDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { CommentSection } from "@/components/comments/CommentSection";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { cn } from "@/lib/utils";

// Types
interface Job {
    id: string;
    job_name: string;
    job_number?: string;
    client?: { full_name?: string; company_name: string };
    status: string;
    priority?: string;
    start_date?: string;
    end_date?: string;
    created_at?: string;
    client_id: string;
    completion_percent?: number | null;
    cta?: string | null;
    mandates?: string | null;
}

interface Client {
    id: string;
    full_name?: string;
    company_name: string;
}

interface Process {
    id: string;
    name: string;
    description?: string;
    sequence_number: number;
    hourly_rate?: number;
    is_active?: boolean;
}

interface JobProcess {
    id: string;
    job_id: string;
    process_lookup_id?: string;
    process_id?: string;
    status: string;
    is_revision?: boolean;
    revision_number?: number | null;
    process?: { id: string; name: string; sequence_number: number };
}

interface Contributor {
    id: string;
    full_name: string;
    email: string;
}

interface Assignment {
    id: string;
    job_process_id: string;
    contributor_id: string;
    status: string;
    progress: number;
    description?: string;
    priority?: string;
    start_date?: string;
    end_date?: string;
    created_at?: string;
    contributor?: { full_name: string; email?: string };
    job_process?: {
        id: string;
        status: string;
        is_revision?: boolean;
        revision_number?: number | null;
        job?: { id: string; job_name: string; job_number: string; client?: { company_name: string }; client_id?: string };
        process?: { id: string; name: string; sequence_number: number };
    };
}

export default function JobsAndAssignmentsPage() {
    const router = useRouter();
    const { user, loading: authLoading, canAssignWork } = useAuth();
    const { toast } = useToast();
    const [activeTab, setActiveTab] = useState<"jobs" | "assignments" | "processes">("jobs");

    // Redirect if no permission
    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            router.replace("/login");
            return;
        }
        if (!canAssignWork) {
            router.replace("/contributor_dashboard");
            return;
        }
    }, [authLoading, user, canAssignWork, router]);

    // ========== JOBS TAB ==========
    const [jobs, setJobs] = useState<Job[]>([]);
    const [jobsLoading, setJobsLoading] = useState(true);
    const [jobSearch, setJobSearch] = useState("");
    const [jobStatusFilter, setJobStatusFilter] = useState("all");
    const [jobPriorityFilter, setJobPriorityFilter] = useState("all");
    const [isAddJobOpen, setIsAddJobOpen] = useState(false);
    const [isEditJobOpen, setIsEditJobOpen] = useState(false);
    const [isJobDetailsOpen, setIsJobDetailsOpen] = useState(false);
    const [isDeleteJobOpen, setIsDeleteJobOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);

    const fetchJobs = useCallback(async () => {
        setJobsLoading(true);
        try {
            const params = new URLSearchParams();
            if (jobSearch) params.append("search", jobSearch);
            if (jobStatusFilter !== "all") params.append("status", jobStatusFilter);
            if (jobPriorityFilter !== "all") params.append("priority", jobPriorityFilter);
            const res = await fetch(`/api/jobs?${params.toString()}`);
            const data = await res.json();
            if (data.success) setJobs(data.data || []);
            else throw new Error(data.error);
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to fetch jobs", variant: "destructive" });
        } finally {
            setJobsLoading(false);
        }
    }, [jobSearch, jobStatusFilter, jobPriorityFilter, toast]);

    useEffect(() => {
        if (user && canAssignWork) fetchJobs();
    }, [user, canAssignWork, fetchJobs]);

    const handleDeleteJob = async (jobId: string) => {
        try {
            const res = await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
            const data = await res.json();
            if (!data.success) throw new Error(data.error);
            toast({ title: "Success", description: "Job deleted successfully" });
            fetchJobs();
            setIsDeleteJobOpen(false);
            setSelectedJob(null);
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to delete job", variant: "destructive" });
        }
    };

    const jobStatusColors: Record<string, string> = {
        active: "default",
        on_hold: "secondary",
        completed: "outline",
        cancelled: "destructive",
    };
    const jobPriorityColors: Record<string, string> = {
        low: "secondary",
        medium: "default",
        high: "destructive",
    };

    // ========== ASSIGNMENTS TAB ==========
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [filteredAssignments, setFilteredAssignments] = useState<Assignment[]>([]);
    const [assignmentsLoading, setAssignmentsLoading] = useState(true);
    const [clients, setClients] = useState<Client[]>([]);
    const [jobsForAssign, setJobsForAssign] = useState<Job[]>([]);
    const [jobProcesses, setJobProcesses] = useState<JobProcess[]>([]);
    const [processes, setProcesses] = useState<Process[]>([]);
    const [contributors, setContributors] = useState<Contributor[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [contributorFilter, setContributorFilter] = useState("all");
    const [clientFilter, setClientFilter] = useState("all");
    const [jobFilter, setJobFilter] = useState("all");
    const [jobNumberFilter, setJobNumberFilter] = useState("");
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const [selectedClient, setSelectedClient] = useState("");
    const [selectedJobId, setSelectedJobId] = useState("");
    const [selectedJobProcessId, setSelectedJobProcessId] = useState("");
    const [selectedContributors, setSelectedContributors] = useState<string[]>([]);
    const [description, setDescription] = useState("");
    const [priority, setPriority] = useState("medium");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [saving, setSaving] = useState(false);
    const [isRevisionFlow, setIsRevisionFlow] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
    const [editStatus, setEditStatus] = useState("");
    const [editProgress, setEditProgress] = useState(0);
    const [editDescription, setEditDescription] = useState("");
    const [editPriority, setEditPriority] = useState("medium");
    const [editStartDate, setEditStartDate] = useState("");
    const [editEndDate, setEditEndDate] = useState("");
    const [updating, setUpdating] = useState(false);
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [viewingAssignment, setViewingAssignment] = useState<Assignment | null>(null);
    const [comments, setComments] = useState<any[]>([]);
    const [timeEntries, setTimeEntries] = useState<any[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);
    const [viewTab, setViewTab] = useState<"details" | "comments" | "time-logs">("details");
    const [existingAttachments, setExistingAttachments] = useState<{ name: string; url: string }[]>([]);
    const [editAttachments, setEditAttachments] = useState<File[]>([]);
    const [attachments, setAttachments] = useState<File[]>([]);
    const [processCatalog, setProcessCatalog] = useState<Process[]>([]);
    const [processesLoading, setProcessesLoading] = useState(false);
    const [processSearch, setProcessSearch] = useState("");
    const [processSequenceFilter, setProcessSequenceFilter] = useState("all");
    const [processDialogOpen, setProcessDialogOpen] = useState(false);
    const [selectedProcess, setSelectedProcess] = useState<Process | undefined>(undefined);
    const [processDeleteId, setProcessDeleteId] = useState<string | null>(null);

    const filteredJobsForAssign = selectedClient ? jobsForAssign.filter((j) => j.client_id === selectedClient) : [];
    const jobsForFilter = clientFilter !== "all" ? jobsForAssign.filter((j) => j.client_id === clientFilter) : jobsForAssign;

    const fetchAssignments = useCallback(async () => {
        try {
            const res = await fetch("/api/job-process-assignments", { credentials: "include" });
            const data = await res.json();
            if (data.success) setAssignments(data.data || []);
        } catch (e) {
            console.error("Failed to fetch assignments", e);
        }
    }, []);

    const fetchProcessCatalog = useCallback(async () => {
        setProcessesLoading(true);
        try {
            const res = await fetch("/api/processes?include_inactive=true", { credentials: "include" });
            const data = await res.json();
            if (data.success) {
                setProcessCatalog(data.data || []);
            } else {
                throw new Error(data.error || "Failed to fetch processes");
            }
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to fetch processes", variant: "destructive" });
        } finally {
            setProcessesLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        if (user && canAssignWork && activeTab === "assignments") {
            setAssignmentsLoading(true);
            Promise.all([
                fetch("/api/job-process-assignments", { credentials: "include" }),
                fetch("/api/clients?status=active", { credentials: "include" }),
                fetch("/api/jobs", { credentials: "include" }),
                fetch("/api/employees", { credentials: "include" }),
                fetch("/api/processes", { credentials: "include" }),
            ])
                .then(([aRes, cRes, jRes, eRes, pRes]) =>
                    Promise.all([aRes.json(), cRes.json(), jRes.json(), eRes.json(), pRes.json()])
                )
                .then(([aData, cData, jData, eData, pData]) => {
                    if (aData.success) {
                        setAssignments(aData.data || []);
                        setFilteredAssignments(aData.data || []);
                    }
                    if (cData.success) setClients(cData.data || []);
                    if (jData.success) setJobsForAssign(jData.data || []);
                    if (eData.success) setContributors(eData.data || []);
                    if (pData.success) setProcesses(pData.data || []);
                })
                .catch(() => toast({ title: "Error", description: "Failed to load data", variant: "destructive" }))
                .finally(() => setAssignmentsLoading(false));
        }
    }, [user, canAssignWork, activeTab, toast]);

    useEffect(() => {
        if (selectedJobId) {
            fetch(`/api/job-processes?job_id=${selectedJobId}`)
                .then((r) => r.json())
                .then((d) => setJobProcesses(d.success ? d.data || [] : []));
        } else setJobProcesses([]);
    }, [selectedJobId]);

    useEffect(() => {
        if (user && canAssignWork && activeTab === "processes") {
            fetchProcessCatalog();
        }
    }, [user, canAssignWork, activeTab, fetchProcessCatalog]);

    useEffect(() => {
        let result = assignments;
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter(
                (a) =>
                    a.contributor?.full_name?.toLowerCase().includes(q) ||
                    a.job_process?.job?.job_name?.toLowerCase().includes(q) ||
                    a.job_process?.job?.job_number?.toLowerCase().includes(q) ||
                    a.job_process?.job?.client?.company_name?.toLowerCase().includes(q) ||
                    a.job_process?.process?.name?.toLowerCase().includes(q)
            );
        }
        if (statusFilter !== "all") result = result.filter((a) => a.status === statusFilter);
        if (contributorFilter !== "all") result = result.filter((a) => a.contributor_id === contributorFilter);
        if (clientFilter !== "all") {
            result = result.filter((a) => (a.job_process?.job as { client_id?: string })?.client_id === clientFilter);
        }
        if (jobFilter !== "all") result = result.filter((a) => a.job_process?.job?.id === jobFilter);
        if (jobNumberFilter.trim()) {
            const q = jobNumberFilter.trim().toLowerCase();
            result = result.filter((a) => a.job_process?.job?.job_number?.toLowerCase().includes(q));
        }
        setFilteredAssignments(result);
    }, [searchQuery, statusFilter, contributorFilter, clientFilter, jobFilter, jobNumberFilter, assignments]);

    const handleAddAssignment = () => {
        setSelectedClient("");
        setSelectedJobId("");
        setSelectedJobProcessId("");
        setSelectedContributors([]);
        setDescription("");
        setPriority("medium");
        setStartDate("");
        setEndDate("");
        setAttachments([]);
        setIsRevisionFlow(false);
        setAddDialogOpen(true);
    };

    const handleContributorToggle = (id: string) => {
        setSelectedContributors((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const handleSaveAssignment = async () => {
        if (!selectedJobProcessId || selectedContributors.length === 0 || !priority || !startDate || !endDate) {
            toast({ title: "Error", description: "Please select process, at least one contributor, priority, and dates.", variant: "destructive" });
            return;
        }
        if (new Date(endDate) < new Date(startDate)) {
            toast({ title: "Error", description: "End date cannot be before start date.", variant: "destructive" });
            return;
        }
        setSaving(true);
        try {
            let jobProcessIdToUse = selectedJobProcessId;
            if (isRevisionFlow) {
                const revRes = await fetch("/api/job-processes", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ is_revision: true, revision_of_job_process_id: selectedJobProcessId }),
                });
                const revData = await revRes.json();
                if (!revData.success || !revData.data?.id) throw new Error(revData.error || "Failed to create revision");
                jobProcessIdToUse = revData.data.id;
            }
            const results = await Promise.all(
                selectedContributors.map((contributorId) =>
                    fetch("/api/job-process-assignments", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({
                            job_process_id: jobProcessIdToUse,
                            contributor_id: contributorId,
                            description: description || null,
                            priority,
                            start_date: startDate,
                            end_date: endDate,
                        }),
                    }).then((r) => r.json())
                )
            );
            const failures = results.filter((r) => !r.success);
            const successes = results.filter((r) => r.success);
            if (successes.length > 0) {
                toast({ title: "Success", description: `${successes.length} assignment(s) created${failures.length ? `, ${failures.length} failed` : ""}` });
                setAddDialogOpen(false);
                fetchAssignments();
            } else throw new Error(failures[0]?.error || "Failed to create assignments");
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to assign process", variant: "destructive" });
        } finally {
            setSaving(false);
        }
    };

    const fetchAssignmentComments = useCallback(async (jobProcessId: string) => {
        if (!jobProcessId) return;
        setLoadingComments(true);
        try {
            const res = await fetch(`/api/comments?job_process_id=${jobProcessId}`, { credentials: "include" });
            const data = await res.json();
            if (data.success) setComments(data.data || []);
        } finally {
            setLoadingComments(false);
        }
    }, []);

    const fetchAssignmentTimeEntries = useCallback(async (jobProcessId: string) => {
        if (!jobProcessId) return;
        setLoadingTimeEntries(true);
        try {
            const res = await fetch(`/api/time-entries?job_process_id=${jobProcessId}`);
            const data = await res.json();
            if (data.success) setTimeEntries(data.data || []);
        } finally {
            setLoadingTimeEntries(false);
        }
    }, []);

    const handleRowClick = (assignment: Assignment) => {
        setViewingAssignment(assignment);
        setViewDialogOpen(true);
        setViewTab("details");
        if (assignment.job_process_id) {
            fetchAssignmentComments(assignment.job_process_id);
            fetchAssignmentTimeEntries(assignment.job_process_id);
        }
    };

    const handleEditClick = (assignment: Assignment) => {
        setEditingAssignment(assignment);
        setEditStatus(assignment.status || "pending");
        setEditProgress(assignment.progress ?? 0);
        setEditDescription(assignment.description || "");
        setEditPriority(assignment.priority || "medium");
        setEditStartDate(assignment.start_date ? assignment.start_date.split("T")[0] : "");
        setEditEndDate(assignment.end_date ? assignment.end_date.split("T")[0] : "");
        setEditAttachments([]);
        setExistingAttachments((assignment as any).attachments || []);
        setEditDialogOpen(true);
    };

    const handleUpdateAssignment = async () => {
        if (!editingAssignment) return;
        setUpdating(true);
        try {
            const res = await fetch("/api/job-process-assignments", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    id: editingAssignment.id,
                    status: editStatus,
                    progress: editProgress,
                    description: editDescription || null,
                    priority: editPriority,
                    start_date: editStartDate || null,
                    end_date: editEndDate || null,
                }),
            });
            const data = await res.json();
            if (data.success) {
                toast({ title: "Success", description: "Assignment updated successfully" });
                setAssignments((prev) =>
                    prev.map((a) =>
                        a.id === editingAssignment.id
                            ? { ...a, status: editStatus, progress: editProgress, description: editDescription, priority: editPriority, start_date: editStartDate, end_date: editEndDate }
                            : a
                    )
                );
                setEditDialogOpen(false);
                setEditingAssignment(null);
            } else throw new Error(data.error);
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to update assignment", variant: "destructive" });
        } finally {
            setUpdating(false);
        }
    };

    const handleDeleteAssignment = async (assignmentId: string) => {
        if (!confirm("Are you sure you want to remove this assignment?")) return;
        try {
            const res = await fetch(`/api/job-process-assignments?id=${assignmentId}`, { method: "DELETE", credentials: "include" });
            const data = await res.json();
            if (data.success) {
                toast({ title: "Success", description: "Assignment removed" });
                setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
            } else throw new Error(data.error);
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to remove assignment", variant: "destructive" });
        }
    };

    const handleAddProcess = () => {
        setSelectedProcess(undefined);
        setProcessDialogOpen(true);
    };

    const handleEditProcess = (process: Process) => {
        setSelectedProcess(process);
        setProcessDialogOpen(true);
    };

    const handleDeleteProcess = async () => {
        if (!processDeleteId) return;
        try {
            const res = await fetch(`/api/processes?id=${processDeleteId}`, {
                method: "DELETE",
                credentials: "include",
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error || "Failed to delete process");
            toast({ title: "Success", description: "Process deleted successfully" });
            setProcessDeleteId(null);
            fetchProcessCatalog();
        } catch (e: any) {
            toast({ title: "Error", description: e.message || "Failed to delete process", variant: "destructive" });
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "completed": return "bg-green-500";
            case "in_progress": return "bg-blue-500";
            case "blocked": return "bg-red-500";
            default: return "bg-gray-500";
        }
    };
    const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
        switch (status) {
            case "completed": return "default";
            case "in_progress": return "secondary";
            case "blocked": return "destructive";
            default: return "outline";
        }
    };

    const filteredProcesses = processCatalog.filter((process) => {
        const matchesSearch = !processSearch.trim() || [process.name, process.description || ""]
            .join(" ")
            .toLowerCase()
            .includes(processSearch.trim().toLowerCase());
        const matchesSequence = processSequenceFilter === "all" || String(process.sequence_number) === processSequenceFilter;
        return matchesSearch && matchesSequence;
    });
    const processSequenceOptions = Array.from(new Set(processCatalog.map((p) => p.sequence_number)))
        .sort((a, b) => a - b);

    if (authLoading || !user || !canAssignWork) {
        return (
            <div className="flex min-h-[200px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold">Jobs & Assignments</h1>
                    <p className="text-sm text-muted-foreground">Create and edit jobs, and assign processes to contributors.</p>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "jobs" | "assignments" | "processes")} className="space-y-4">
                <TabsList className="grid w-full max-w-lg grid-cols-3">
                    <TabsTrigger value="jobs" className="gap-2">
                        <Briefcase className="h-4 w-4" />
                        Jobs
                    </TabsTrigger>
                    <TabsTrigger value="assignments" className="gap-2">
                        <Users className="h-4 w-4" />
                        Assignments
                    </TabsTrigger>
                    <TabsTrigger value="processes" className="gap-2">
                        <CheckSquare className="h-4 w-4" />
                        Processes
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="jobs" className="space-y-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                            <div>
                                <CardTitle>Job List</CardTitle>
                                <CardDescription>Create, edit, and delete jobs (only visible to you and admins).</CardDescription>
                            </div>
                            <Button onClick={() => setIsAddJobOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                New Job
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-wrap gap-3 mb-4">
                                <div className="relative flex-1 min-w-[200px]">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search by job name..."
                                        value={jobSearch}
                                        onChange={(e) => setJobSearch(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                                <Select value={jobStatusFilter} onValueChange={setJobStatusFilter}>
                                    <SelectTrigger className="w-full sm:w-[140px]">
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
                                <Select value={jobPriorityFilter} onValueChange={setJobPriorityFilter}>
                                    <SelectTrigger className="w-full sm:w-[140px]">
                                        <SelectValue placeholder="Priority" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Priority</SelectItem>
                                        <SelectItem value="low">Low</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                    </SelectContent>
                                </Select>

                                {(jobSearch || jobStatusFilter !== "all" || jobPriorityFilter !== "all") && (
                                    <Button variant="ghost" size="sm" className="h-8" onClick={() => {
                                        setJobSearch("");
                                        setJobStatusFilter("all");
                                        setJobPriorityFilter("all");
                                    }}>
                                        Clear
                                    </Button>
                                )}
                            </div>
                            {jobsLoading ? (
                                <div className="flex justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : jobs.length === 0 ? (
                                <div className="text-center py-12">
                                    <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                    <p className="text-muted-foreground">No jobs found</p>
                                    <Button variant="outline" className="mt-4" onClick={() => setIsAddJobOpen(true)}>
                                        <Plus className="mr-2 h-4 w-4" />
                                        Create First Job
                                    </Button>
                                </div>
                            ) : (
                                <div className="min-w-0 overflow-x-auto rounded-md border">
                                    <Table className="w-full min-w-0 table-fixed">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[10%] min-w-0 px-2 py-3 text-left">Job Number</TableHead>
                                                <TableHead className="w-[20%] min-w-0 px-2 py-3 text-left">Job Name</TableHead>
                                                <TableHead className="w-[17%] min-w-0 px-2 py-3 text-left">Client</TableHead>
                                                <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">Status</TableHead>
                                                <TableHead className="w-[8%] min-w-0 px-1 py-3 text-left">Priority</TableHead>
                                                <TableHead className="w-[11%] min-w-0 px-1 py-3 text-left">% Done</TableHead>
                                                <TableHead className="w-[18%] min-w-0 px-1 py-3 text-left">Start / End</TableHead>
                                                <TableHead className="w-[8%] min-w-0 px-1 py-3 text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {jobs.map((job) => (
                                                <TableRow
                                                    key={job.id}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => {
                                                        setSelectedJob(job);
                                                        setIsJobDetailsOpen(true);
                                                    }}
                                                >
                                                    <TableCell className="px-2 py-2 align-middle font-mono text-xs sm:text-sm whitespace-nowrap">{job.job_number || "-"}</TableCell>
                                                    <TableCell className="max-w-0 px-2 py-2 align-middle font-medium" title={job.job_name}>
                                                        <span className="line-clamp-2 break-words sm:truncate sm:whitespace-nowrap">{job.job_name}</span>
                                                    </TableCell>
                                                    <TableCell className="max-w-0 px-2 py-2 align-middle" title={job.client?.company_name}>
                                                        <span className="line-clamp-2 break-words text-sm sm:truncate sm:whitespace-nowrap">{job.client?.company_name || "-"}</span>
                                                    </TableCell>
                                                    <TableCell className="px-1 py-2 align-middle">
                                                        <Badge variant={jobStatusColors[job.status] as any} className="max-w-full truncate text-[10px] capitalize sm:text-xs">{job.status.replace("_", " ")}</Badge>
                                                    </TableCell>
                                                    <TableCell className="px-1 py-2 align-middle">
                                                        {job.priority ? (
                                                            <Badge variant={jobPriorityColors[job.priority] as any} className="max-w-full truncate text-[10px] sm:text-xs">
                                                                {job.priority.charAt(0).toUpperCase() + job.priority.slice(1)}
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-muted-foreground">-</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="px-1 py-2 align-middle">
                                                        {job.completion_percent != null ? (
                                                            <div className="flex min-w-0 items-center gap-1">
                                                                <Progress value={job.completion_percent} className="h-2 w-8 flex-shrink-0 sm:w-12" />
                                                                <span className="text-xs tabular-nums sm:text-sm">{job.completion_percent}%</span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground">-</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="px-1 py-2 align-middle text-xs text-muted-foreground whitespace-nowrap sm:text-sm">
                                                        {job.start_date ? new Date(job.start_date).toLocaleDateString() : "-"} / {job.end_date ? new Date(job.end_date).toLocaleDateString() : "-"}
                                                    </TableCell>
                                                    <TableCell className="px-1 py-2 text-right align-middle">
                                                        <div className="flex justify-end gap-0.5 sm:gap-2">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedJob(job);
                                                                    setIsEditJobOpen(true);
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
                                                                    setIsDeleteJobOpen(true);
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
                            )}
                        </CardContent>
                    </Card>

                    <CreateJobStepperDialog
                        open={isAddJobOpen}
                        onClose={() => setIsAddJobOpen(false)}
                        onSuccess={fetchJobs}
                        variant="dialog"
                    />
                    <AddEditJobDialog
                        open={isEditJobOpen}
                        onClose={() => {
                            setIsEditJobOpen(false);
                            setSelectedJob(null);
                        }}
                        job={selectedJob ?? undefined}
                        onSuccess={fetchJobs}
                    />
                    <JobDetailsDialog
                        open={isJobDetailsOpen}
                        onClose={() => {
                            setIsJobDetailsOpen(false);
                            setSelectedJob(null);
                        }}
                        job={selectedJob ?? undefined}
                    />
                    <DeleteConfirmDialog
                        open={isDeleteJobOpen}
                        onClose={() => {
                            setIsDeleteJobOpen(false);
                            setSelectedJob(null);
                        }}
                        onConfirm={async () => {
                            if (selectedJob) await handleDeleteJob(selectedJob.id);
                        }}
                        title="Delete Job?"
                        message="Are you sure you want to delete this job? All associated processes and assignments will be affected."
                        itemName={selectedJob?.job_name}
                    />
                </TabsContent>

                <TabsContent value="assignments" className="space-y-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <Users className="h-4 w-4" />
                                    Process Assignments
                                </CardTitle>
                                <CardDescription>Create, edit, view, and remove process assignments.</CardDescription>
                            </div>
                            <Button onClick={handleAddAssignment}>
                                <Plus className="mr-2 h-4 w-4" />
                                New Assignment
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-wrap items-end gap-2 mb-4">
                                <div className="relative min-w-[140px] w-full sm:w-auto">
                                    <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search..."
                                        className="pl-7 h-8 text-sm"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className="w-full sm:w-[120px] h-8 text-sm">
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="pending">Pending</SelectItem>
                                        <SelectItem value="in_progress">In Progress</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                        <SelectItem value="blocked">Blocked</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={contributorFilter} onValueChange={setContributorFilter}>
                                    <SelectTrigger className="w-full sm:w-[140px] h-8 text-sm">
                                        <SelectValue placeholder="Contributor" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Contributors</SelectItem>
                                        {contributors.map((c) => (
                                            <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={clientFilter} onValueChange={(v) => { setClientFilter(v); setJobFilter("all"); }}>
                                    <SelectTrigger className="w-full sm:w-[140px] h-8 text-sm">
                                        <SelectValue placeholder="Client" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Clients</SelectItem>
                                        {clients.map((c) => (
                                            <SelectItem key={c.id} value={c.id}>{c.company_name || c.full_name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={jobFilter} onValueChange={setJobFilter}>
                                    <SelectTrigger className="w-full sm:w-[180px] h-8 text-sm">
                                        <SelectValue placeholder="Job" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Jobs</SelectItem>
                                        {jobsForFilter.map((j) => (
                                            <SelectItem key={j.id} value={j.id}>
                                                {j.job_number ? `${j.job_number} · ` : ""}{j.job_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Input
                                    placeholder="Job #"
                                    className="w-full sm:w-[120px] h-8 text-sm font-mono"
                                    value={jobNumberFilter}
                                    onChange={(e) => setJobNumberFilter(e.target.value)}
                                />

                                {(searchQuery || statusFilter !== "all" || contributorFilter !== "all" || clientFilter !== "all" || jobFilter !== "all" || jobNumberFilter.trim()) && (
                                    <Button variant="ghost" size="sm" className="h-8" onClick={() => {
                                        setSearchQuery("");
                                        setStatusFilter("all");
                                        setContributorFilter("all");
                                        setClientFilter("all");
                                        setJobFilter("all");
                                        setJobNumberFilter("");
                                    }}>
                                        Clear
                                    </Button>
                                )}
                            </div>
                            {assignmentsLoading ? (
                                <div className="flex justify-center py-8">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : filteredAssignments.length === 0 ? (
                                <div className="text-center py-8">
                                    <Users className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
                                    <h3 className="font-semibold">No Assignments Found</h3>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        {searchQuery || statusFilter !== "all" || contributorFilter !== "all" || clientFilter !== "all" || jobFilter !== "all" || jobNumberFilter.trim()
                                            ? "No assignments match your filters."
                                            : "Click 'New Assignment' to assign a process."}
                                    </p>
                                    {!searchQuery && statusFilter === "all" && contributorFilter === "all" && clientFilter === "all" && jobFilter === "all" && !jobNumberFilter.trim() && (
                                        <Button onClick={handleAddAssignment} size="sm" className="mt-3">
                                            <Plus className="h-4 w-4 mr-1.5" />
                                            New Assignment
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <div className="min-w-0 overflow-x-auto rounded-md border">
                                    <Table className="w-full min-w-0 table-fixed">
                                        <TableHeader>
                                            <TableRow className="text-xs">
                                                <TableHead className="w-[12%] min-w-0 px-2 py-2">Contributor</TableHead>
                                                <TableHead className="w-[8%] min-w-0 px-2 py-2">Job #</TableHead>
                                                <TableHead className="w-[18%] min-w-0 px-2 py-2">Client / Job</TableHead>
                                                <TableHead className="w-[14%] min-w-0 px-2 py-2">Process</TableHead>
                                                <TableHead className="w-[7%] min-w-0 px-1 py-2 text-center">Priority</TableHead>
                                                <TableHead className="w-[9%] min-w-0 px-1 py-2 text-center">Status</TableHead>
                                                <TableHead className="w-[12%] min-w-0 px-1 py-2 text-center">Progress</TableHead>
                                                <TableHead className="w-[10%] min-w-0 px-1 py-2 text-center">Dates</TableHead>
                                                <TableHead className="w-[10%] min-w-0 px-1 py-2 text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredAssignments.map((assignment) => (
                                                <TableRow
                                                    key={assignment.id}
                                                    className="cursor-pointer hover:bg-muted/50 text-sm"
                                                    onClick={() => handleRowClick(assignment)}
                                                >
                                                    <TableCell className="max-w-0 py-2 px-2 font-medium" title={assignment.contributor?.full_name || undefined}>
                                                        <span className="block truncate">{assignment.contributor?.full_name || "-"}</span>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 font-mono text-xs text-muted-foreground">{assignment.job_process?.job?.job_number || "-"}</TableCell>
                                                    <TableCell className="py-2 px-3">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs text-muted-foreground">{assignment.job_process?.job?.client?.company_name || "-"}</span>
                                                            <span className="font-medium truncate max-w-[160px]" title={assignment.job_process?.job?.job_name}>
                                                                {assignment.job_process?.job?.job_name || "-"}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="truncate max-w-[140px]" title={getJobProcessDisplayName(assignment.job_process?.process?.name ?? "-", { isRevision: assignment.job_process?.is_revision, revisionNumber: assignment.job_process?.revision_number })}>
                                                                {getJobProcessDisplayName(assignment.job_process?.process?.name ?? "-", { isRevision: assignment.job_process?.is_revision, revisionNumber: assignment.job_process?.revision_number })}
                                                            </span>
                                                            {assignment.job_process?.is_revision && (
                                                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">R{assignment.job_process?.revision_number ?? ""}</Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-center">
                                                        <Badge variant={(assignment as any).priority === "high" ? "destructive" : (assignment as any).priority === "low" ? "secondary" : "outline"} className="capitalize text-[10px] px-1.5 py-0 h-5">
                                                            {(assignment as any).priority || "Med"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-center">
                                                        <Badge variant={getStatusBadgeVariant(assignment.status)} className="capitalize text-[10px] px-1.5 py-0 h-5">
                                                            <span className={cn("w-1.5 h-1.5 rounded-full mr-1", getStatusColor(assignment.status))} />
                                                            {assignment.status === "in_progress" ? "Active" : assignment.status === "completed" ? "Done" : assignment.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <div className="h-1.5 w-12 bg-muted rounded-full overflow-hidden">
                                                                <div className="h-full bg-primary transition-all" style={{ width: `${assignment.progress}%` }} />
                                                            </div>
                                                            <span className="text-xs text-muted-foreground w-7">{assignment.progress}%</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-center text-xs">
                                                        {assignment.start_date ? new Date(assignment.start_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "-"} / {assignment.end_date ? new Date(assignment.end_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "-"}
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-right">
                                                        <div className="flex justify-end gap-0.5">
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-7 w-7"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleEditClick(assignment);
                                                                }}
                                                            >
                                                                <Edit className="h-3.5 w-3.5" />
                                                            </Button>
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-7 w-7 text-destructive hover:text-destructive"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleDeleteAssignment(assignment.id);
                                                                }}
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Add Assignment Dialog */}
                    <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
                        <DialogContent className="max-w-xl max-h-[90vh] flex flex-col p-0 gap-0">
                            <div className="px-6 pt-6 pb-2">
                                <DialogHeader>
                                    <DialogTitle className="text-xl">Assign Process</DialogTitle>
                                    <DialogDescription className="text-sm mt-1">Choose the job and process, then assign to contributors.</DialogDescription>
                                </DialogHeader>
                            </div>
                            <ScrollArea className="flex-1 px-6 overflow-y-auto">
                                <div className="space-y-5 pb-6 pr-4">
                                    <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                        <div className="flex items-center gap-2">
                                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">Job</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-muted-foreground">Client</Label>
                                                <Select
                                                    value={selectedClient}
                                                    onValueChange={(v) => {
                                                        setSelectedClient(v);
                                                        setSelectedJobId("");
                                                        setSelectedJobProcessId("");
                                                    }}
                                                >
                                                    <SelectTrigger className="h-9">
                                                        <SelectValue placeholder="Select client" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {clients.map((c) => (
                                                            <SelectItem key={c.id} value={c.id}>{c.company_name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-muted-foreground">Job</Label>
                                                <Select
                                                    value={selectedJobId}
                                                    onValueChange={(v) => { setSelectedJobId(v); setSelectedJobProcessId(""); }}
                                                    disabled={!selectedClient}
                                                >
                                                    <SelectTrigger className="h-9">
                                                        <SelectValue placeholder={selectedClient ? "Select job" : "Select client first"} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {filteredJobsForAssign.map((j) => (
                                                            <SelectItem key={j.id} value={j.id}>{j.job_number} — {j.job_name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                        <div className="flex items-center gap-2">
                                            <CheckSquare className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">Process</span>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-medium text-muted-foreground">Type</Label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsRevisionFlow(false)}
                                                    className={cn(
                                                        "flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors",
                                                        !isRevisionFlow ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted/50"
                                                    )}
                                                >
                                                    <span className="text-sm font-medium">New work</span>
                                                    <span className="text-xs text-muted-foreground">Assign as usual</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => { setIsRevisionFlow(true); setSelectedJobProcessId(""); }}
                                                    className={cn(
                                                        "flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors",
                                                        isRevisionFlow ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted/50"
                                                    )}
                                                >
                                                    <span className="text-sm font-medium">Revision</span>
                                                    <span className="text-xs text-muted-foreground">Create revision then assign</span>
                                                </button>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-muted-foreground">Process</Label>
                                                <Select
                                                    value={selectedJobProcessId}
                                                    onValueChange={setSelectedJobProcessId}
                                                    disabled={!selectedJobId}
                                                >
                                                    <SelectTrigger className="h-9">
                                                        <SelectValue placeholder={selectedJobId ? "Select process" : "Select job first"} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {jobProcesses.map((jp) => (
                                                            <SelectItem key={jp.id} value={jp.id}>
                                                                {getJobProcessDisplayName(jp.process?.name ?? "-", { isRevision: jp.is_revision, revisionNumber: jp.revision_number })}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                        <div className="flex items-center gap-2">
                                            <User className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">Assign to</span>
                                        </div>
                                        <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                                            {contributors.map((c) => (
                                                <label key={c.id} className="flex items-center gap-2 cursor-pointer rounded px-2 py-1.5 hover:bg-muted/50">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedContributors.includes(c.id)}
                                                        onChange={() => handleContributorToggle(c.id)}
                                                        className="rounded border-input"
                                                    />
                                                    <span className="text-sm">{c.full_name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Priority</Label>
                                            <Select value={priority} onValueChange={setPriority}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="low">Low</SelectItem>
                                                    <SelectItem value="medium">Medium</SelectItem>
                                                    <SelectItem value="high">High</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Start Date</Label>
                                            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>End Date</Label>
                                            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Description (optional)</Label>
                                        <Textarea placeholder="Notes..." value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
                                    </div>
                                </div>
                            </ScrollArea>
                            <DialogFooter className="border-t px-6 py-4 gap-2">
                                <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
                                <Button
                                    onClick={handleSaveAssignment}
                                    disabled={!selectedJobProcessId || selectedContributors.length === 0 || !priority || !startDate || !endDate || saving}
                                >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                                    Assign Process
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Edit Assignment Dialog */}
                    <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Edit Assignment</DialogTitle>
                                <DialogDescription>
                                    Update assignment for <strong>{editingAssignment?.contributor?.full_name}</strong>
                                    {editingAssignment?.job_process?.process?.name && (
                                        <span className="block mt-1">
                                            Process: <strong>{getJobProcessDisplayName(editingAssignment.job_process.process.name, { isRevision: editingAssignment.job_process.is_revision, revisionNumber: editingAssignment.job_process.revision_number })}</strong>
                                        </span>
                                    )}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid gap-2">
                                    <Label>Status</Label>
                                    <Select value={editStatus} onValueChange={setEditStatus}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="pending">Pending</SelectItem>
                                            <SelectItem value="in_progress">In Progress</SelectItem>
                                            <SelectItem value="completed">Completed</SelectItem>
                                            <SelectItem value="blocked">Blocked</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-2">
                                    <div className="flex items-center justify-between">
                                        <Label>Progress</Label>
                                        <span className="text-sm text-muted-foreground">{editProgress}%</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Slider min={0} max={100} step={5} value={[editProgress]} onValueChange={(v) => setEditProgress(v[0])} className="flex-1" />
                                        <Input type="number" min={0} max={100} value={editProgress} onChange={(e) => setEditProgress(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))} className="w-16 text-center" />
                                    </div>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Description</Label>
                                    <Textarea placeholder="Notes..." value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Priority</Label>
                                    <Select value={editPriority} onValueChange={setEditPriority}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="low">Low</SelectItem>
                                            <SelectItem value="medium">Medium</SelectItem>
                                            <SelectItem value="high">High</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label>Start Date</Label>
                                        <Input type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>End Date</Label>
                                        <Input type="date" value={editEndDate} onChange={(e) => setEditEndDate(e.target.value)} />
                                    </div>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handleUpdateAssignment} disabled={updating}>
                                    {updating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                    Update
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* View Assignment Dialog */}
                    <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
                        <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col p-0">
                            <div className="px-6 pt-6 pb-4 border-b bg-muted/30">
                                <DialogTitle className="text-xl font-semibold mb-1">
                                    {viewingAssignment?.job_process?.process?.name || "Process Details"}
                                    {viewingAssignment?.job_process?.is_revision && (
                                        <Badge variant="secondary" className="ml-2 text-xs">Revision {viewingAssignment?.job_process?.revision_number}</Badge>
                                    )}
                                </DialogTitle>
                                <DialogDescription className="text-sm text-muted-foreground">
                                    {viewingAssignment?.job_process?.job?.job_name} · {viewingAssignment?.job_process?.job?.client?.company_name}
                                </DialogDescription>
                            </div>
                            {viewingAssignment && (
                                <Tabs value={viewTab} onValueChange={(v) => setViewTab(v as any)} className="flex-1 flex flex-col overflow-hidden">
                                    <div className="px-6 pt-4 pb-2">
                                        <TabsList className="grid w-full grid-cols-3 h-10">
                                            <TabsTrigger value="details" className="text-sm">Details</TabsTrigger>
                                            <TabsTrigger value="comments" className="gap-1.5 text-sm">
                                                <MessageSquare className="h-3.5 w-3.5" /> Comments {comments.length}
                                            </TabsTrigger>
                                            <TabsTrigger value="time-logs" className="gap-1.5 text-sm">
                                                <History className="h-3.5 w-3.5" /> Time Logs {timeEntries.length}
                                            </TabsTrigger>
                                        </TabsList>
                                    </div>
                                    <TabsContent value="details" className="flex-1 overflow-y-auto mt-0 px-6 pb-6">
                                        <div className="space-y-6 pt-4">
                                            <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/40">
                                                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                                    <span className="text-lg font-semibold text-primary">{viewingAssignment.contributor?.full_name?.charAt(0) || "?"}</span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold">{viewingAssignment.contributor?.full_name || "Unknown"}</p>
                                                    <p className="text-sm text-muted-foreground truncate">{viewingAssignment.contributor?.email || ""}</p>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="p-4 rounded-lg border">
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Status</p>
                                                    <Badge variant={viewingAssignment.status === "completed" ? "default" : viewingAssignment.status === "in_progress" ? "secondary" : "outline"} className="capitalize">
                                                        {viewingAssignment.status?.replace("_", " ") || "pending"}
                                                    </Badge>
                                                </div>
                                                <div className="p-4 rounded-lg border">
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Progress</p>
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                                            <div className="h-full bg-primary transition-all rounded-full" style={{ width: `${viewingAssignment.progress ?? 0}%` }} />
                                                        </div>
                                                        <span className="text-sm font-semibold w-10 text-right">{viewingAssignment.progress ?? 0}%</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="flex justify-between py-2 border-b">
                                                    <span className="text-sm text-muted-foreground">Job Number</span>
                                                    <span className="text-sm font-medium">{viewingAssignment.job_process?.job?.job_number || "-"}</span>
                                                </div>
                                                <div className="flex justify-between py-2 border-b">
                                                    <span className="text-sm text-muted-foreground">Priority</span>
                                                    <Badge variant={(viewingAssignment as any).priority === "high" ? "destructive" : (viewingAssignment as any).priority === "low" ? "secondary" : "outline"} className="capitalize text-xs">
                                                        {(viewingAssignment as any).priority || "medium"}
                                                    </Badge>
                                                </div>
                                                <div className="flex justify-between py-2 border-b">
                                                    <span className="text-sm text-muted-foreground">Start Date</span>
                                                    <span className="text-sm font-medium">{viewingAssignment.start_date ? new Date(viewingAssignment.start_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-"}</span>
                                                </div>
                                                <div className="flex justify-between py-2 border-b">
                                                    <span className="text-sm text-muted-foreground">End Date</span>
                                                    <span className="text-sm font-medium">{viewingAssignment.end_date ? new Date(viewingAssignment.end_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-"}</span>
                                                </div>
                                            </div>
                                            {viewingAssignment.description && (
                                                <div>
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Notes</p>
                                                    <p className="text-sm bg-muted/40 rounded-lg p-4 leading-relaxed">{viewingAssignment.description}</p>
                                                </div>
                                            )}
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="comments" className="flex-1 overflow-y-auto mt-0 px-6 pb-6">
                                        {viewingAssignment?.job_process_id && (
                                            <CommentSection jobProcessId={viewingAssignment.job_process_id} />
                                        )}
                                    </TabsContent>
                                    <TabsContent value="time-logs" className="flex-1 overflow-y-auto mt-0 px-6 pb-6">
                                        <div className="space-y-2">
                                            {loadingTimeEntries ? (
                                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                            ) : timeEntries.length === 0 ? (
                                                <p className="text-sm text-muted-foreground">No time entries yet.</p>
                                            ) : (
                                                timeEntries.map((entry: any) => (
                                                    <div key={entry.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                                        <span>{entry.employee?.full_name || "—"}</span>
                                                        <span className="text-muted-foreground">
                                                            {entry.start_time ? new Date(entry.start_time).toLocaleString() : ""}
                                                            {entry.end_time ? ` – ${new Date(entry.end_time).toLocaleString()}` : " (running)"}
                                                        </span>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </TabsContent>
                                </Tabs>
                            )}
                        </DialogContent>
                    </Dialog>
                </TabsContent>

                <TabsContent value="processes" className="space-y-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                            <div>
                                <CardTitle>Process List</CardTitle>
                                <CardDescription>Create, edit, and delete process templates available in the system.</CardDescription>
                            </div>
                            <Button onClick={handleAddProcess}>
                                <Plus className="mr-2 h-4 w-4" />
                                Add Process
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="mb-4 flex flex-wrap items-end gap-3">
                                <div className="relative flex-1 min-w-[200px]">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search by process name or description..."
                                        value={processSearch}
                                        onChange={(e) => setProcessSearch(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                                <Select value={processSequenceFilter} onValueChange={setProcessSequenceFilter}>
                                    <SelectTrigger className="w-full sm:w-[160px]">
                                        <SelectValue placeholder="Sequence" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Sequences</SelectItem>
                                        {processSequenceOptions.map((seq) => (
                                            <SelectItem key={seq} value={String(seq)}>
                                                Sequence {seq}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {processesLoading ? (
                                <div className="flex justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : filteredProcesses.length === 0 ? (
                                <div className="text-center py-12">
                                    <CheckSquare className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
                                    <h3 className="font-semibold">No Processes Found</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {processSearch.trim() || processSequenceFilter !== "all"
                                            ? "No processes match your filters."
                                            : "Click 'Add Process' to create one."}
                                    </p>
                                </div>
                            ) : (
                                <div className="min-w-0 overflow-x-auto rounded-md border">
                                    <Table className="w-full min-w-[700px]">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[90px]">Order</TableHead>
                                                <TableHead className="w-[200px]">Process Name</TableHead>
                                                <TableHead>Description</TableHead>
                                                <TableHead className="w-[110px]">Hourly Rate</TableHead>
                                                <TableHead className="w-[110px]">Status</TableHead>
                                                <TableHead className="w-[110px] text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredProcesses.map((process) => (
                                                <TableRow key={process.id}>
                                                    <TableCell className="font-medium">{process.sequence_number}</TableCell>
                                                    <TableCell className="font-medium">{process.name}</TableCell>
                                                    <TableCell className="max-w-[320px] truncate text-muted-foreground" title={process.description || "-"}>
                                                        {process.description || "-"}
                                                    </TableCell>
                                                    <TableCell>{typeof process.hourly_rate === "number" ? process.hourly_rate : 0}</TableCell>
                                                    <TableCell>
                                                        <Badge variant={process.is_active === false ? "secondary" : "default"}>
                                                            {process.is_active === false ? "Inactive" : "Active"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => handleEditProcess(process)}
                                                            >
                                                                <Pencil className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="text-destructive hover:text-destructive/90"
                                                                onClick={() => setProcessDeleteId(process.id)}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <AddEditProcessDialog
                        open={processDialogOpen}
                        onClose={() => {
                            setProcessDialogOpen(false);
                            setSelectedProcess(undefined);
                        }}
                        process={selectedProcess}
                        onProcessSaved={fetchProcessCatalog}
                    />

                    <DeleteConfirmDialog
                        open={!!processDeleteId}
                        onClose={() => setProcessDeleteId(null)}
                        onConfirm={handleDeleteProcess}
                        title="Delete Process?"
                        message="Are you sure you want to delete this process? Any job setup using it may be affected."
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}
