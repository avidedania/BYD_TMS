"use client";

import { useState, useEffect, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Search, Filter, Users, Plus, Edit, Trash2, Upload, X, FileIcon, Paperclip, MessageSquare, History, Clock, User, Briefcase, Calendar, CheckSquare, CheckCircle2, Download } from "lucide-react";
import { CommentSection } from "@/components/comments/CommentSection";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAssignmentsRealtime, useCommentsRealtime, useTimeEntriesRealtime } from "@/hooks/use-realtime-subscription";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { cn } from "@/lib/utils";

const AVATAR_COLORS = [
    "bg-blue-100 text-blue-700",
    "bg-green-100 text-green-700",
    "bg-purple-100 text-purple-700",
    "bg-orange-100 text-orange-700",
    "bg-rose-100 text-rose-700",
    "bg-teal-100 text-teal-700",
];

const getInitials = (name: string) =>
    name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

const getAvatarColor = (name: string) => AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];

interface Client {
    id: string;
    full_name: string;
    company_name: string;
}

interface Job {
    id: string;
    job_name: string;
    job_number: string;
    client_id: string;
    client?: {
        company_name: string;
    };
}

interface Process {
    id: string;
    name: string;
    sequence_number: number;
}

interface JobProcess {
    id: string;
    job_id: string;
    process_lookup_id: string;
    status: string;
    start_date?: string;
    due_date?: string;
    is_revision?: boolean;
    revision_of_job_process_id?: string | null;
    revision_number?: number | null;
    process?: {
        id: string;
        name: string;
        sequence_number: number;
    };
    assignments?: Array<{ status?: string }>;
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
    attachments?: { name: string; url: string }[];
    contributor?: {
        full_name: string;
        email?: string;
    };
    job_process?: {
        id: string;
        status: string;
        start_date?: string;
        due_date?: string;
        is_revision?: boolean;
        revision_number?: number | null;
        job?: {
            id: string;
            job_name: string;
            job_number: string;
            client?: {
                company_name: string;
            };
        };
        process?: {
            id: string;
            name: string;
            sequence_number: number;
        };
    };
}

export default function AssignProcessPage() {
    const { toast } = useToast();
    const router = useRouter();
    const { user, loading: authLoading, canAssignWork } = useAuth();
    const [loading, setLoading] = useState(true);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [filteredAssignments, setFilteredAssignments] = useState<Assignment[]>([]);
    
    // Data for dropdowns
    const [clients, setClients] = useState<Client[]>([]);
    const [jobs, setJobs] = useState<Job[]>([]);
    const [jobProcesses, setJobProcesses] = useState<JobProcess[]>([]);
    const [processes, setProcesses] = useState<Process[]>([]);
    const [contributors, setContributors] = useState<Contributor[]>([]);

    // Search & Filter
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [contributorFilter, setContributorFilter] = useState("all");
    const [clientFilter, setClientFilter] = useState("all");
    const [jobFilter, setJobFilter] = useState("all");
    const [jobNumberFilter, setJobNumberFilter] = useState("");

    // Add Assignment Dialog
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const [selectedClient, setSelectedClient] = useState<string>("");
    const [selectedJob, setSelectedJob] = useState<string>("");
    const [selectedJobProcess, setSelectedJobProcess] = useState<string>("");
    const [selectedContributors, setSelectedContributors] = useState<string[]>([]);
    const [description, setDescription] = useState<string>("");
    const [priority, setPriority] = useState<string>("medium");
    const [startDate, setStartDate] = useState<string>("");
    const [endDate, setEndDate] = useState<string>("");
    const [attachments, setAttachments] = useState<File[]>([]);
    const [saving, setSaving] = useState(false);
    const [isRevisionFlow, setIsRevisionFlow] = useState(false);

    // Edit dialog state
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
    const [editStatus, setEditStatus] = useState<string>("");
    const [editProgress, setEditProgress] = useState<number>(0);
    const [editDescription, setEditDescription] = useState<string>("");
    const [editPriority, setEditPriority] = useState<string>("medium");
    const [editStartDate, setEditStartDate] = useState<string>("");
    const [editEndDate, setEditEndDate] = useState<string>("");
    const [editAttachments, setEditAttachments] = useState<File[]>([]);
    const [existingAttachments, setExistingAttachments] = useState<{name: string, url: string}[]>([]);
    const [updating, setUpdating] = useState(false);

    // View Details dialog state
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [viewingAssignment, setViewingAssignment] = useState<Assignment | null>(null);
    const [comments, setComments] = useState<any[]>([]);
    const [timeEntries, setTimeEntries] = useState<any[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);
    const [viewTab, setViewTab] = useState<'details' | 'comments' | 'time-logs'>('details');

    // Filtered jobs based on selected client
    const filteredJobs = selectedClient 
        ? jobs.filter(j => j.client_id === selectedClient)
        : [];

    // Jobs filtered by client for list filters
    const jobsForFilter = clientFilter !== "all"
        ? jobs.filter(j => j.client_id === clientFilter)
        : jobs;

    // Fetch assignments only (for real-time updates)
    const fetchAssignments = useCallback(async () => {
        try {
            const res = await fetch('/api/job-process-assignments', { credentials: 'include' });
            const data = await res.json();
            if (data.success) {
                setAssignments(data.data || []);
            }
        } catch (error) {
            console.error("Failed to fetch assignments", error);
        }
    }, []);

    // Fetch all data on initial load
    // Only admins or employees with can_assign_jobs may access this page
    useEffect(() => {
        if (authLoading) return;
        if (user && !canAssignWork) {
            router.replace("/admin_dashboard");
            return;
        }
    }, [authLoading, user, canAssignWork, router]);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [assignmentsRes, clientsRes, jobsRes, contributorsRes, processesRes] = await Promise.all([
                    fetch('/api/job-process-assignments', { credentials: 'include' }),
                    fetch('/api/clients?status=active', { credentials: 'include' }),
                    fetch('/api/jobs', { credentials: 'include' }),
                    fetch('/api/employees', { credentials: 'include' }),
                    fetch('/api/processes', { credentials: 'include' })
                ]);

                const [assignmentsData, clientsData, jobsData, contributorsData, processesData] = await Promise.all([
                    assignmentsRes.json(),
                    clientsRes.json(),
                    jobsRes.json(),
                    contributorsRes.json(),
                    processesRes.json()
                ]);

                if (assignmentsData.success) {
                    setAssignments(assignmentsData.data || []);
                    setFilteredAssignments(assignmentsData.data || []);
                }
                if (clientsData.success) setClients(clientsData.data || []);
                if (jobsData.success) setJobs(jobsData.data || []);
                if (contributorsData.success) setContributors(contributorsData.data || []);
                if (processesData.success) setProcesses(processesData.data || []);

            } catch (error) {
                console.error("Failed to load data", error);
                toast({
                    title: "Error",
                    description: "Failed to load data",
                    variant: "destructive",
                });
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    // Real-time subscription for assignments updates
    useAssignmentsRealtime(fetchAssignments, true);

    // Fetch job processes when job is selected (only processes linked to that job)
    useEffect(() => {
        if (selectedJob) {
            const fetchJobProcesses = async () => {
                try {
                    const res = await fetch(`/api/job-processes?job_id=${selectedJob}`);
                    const data = await res.json();
                    if (data.success) {
                        setJobProcesses(data.data || []);
                    }
                } catch (error) {
                    console.error("Failed to fetch job processes", error);
                }
            };
            fetchJobProcesses();
        } else {
            setJobProcesses([]);
        }
    }, [selectedJob]);

    // Filter logic
    useEffect(() => {
        let result = assignments;

        if (searchQuery) {
            const lowerQuery = searchQuery.toLowerCase();
            result = result.filter(a =>
                a.contributor?.full_name?.toLowerCase().includes(lowerQuery) ||
                a.job_process?.job?.job_name?.toLowerCase().includes(lowerQuery) ||
                a.job_process?.job?.job_number?.toLowerCase().includes(lowerQuery) ||
                a.job_process?.job?.client?.company_name?.toLowerCase().includes(lowerQuery) ||
                a.job_process?.process?.name?.toLowerCase().includes(lowerQuery)
            );
        }

        if (statusFilter !== "all") {
            result = result.filter(a => a.status === statusFilter);
        }

        if (contributorFilter !== "all") {
            result = result.filter(a => a.contributor_id === contributorFilter);
        }

        if (clientFilter !== "all") {
            result = result.filter(a => {
                const job = a.job_process?.job as { client_id?: string } | undefined;
                return job?.client_id === clientFilter;
            });
        }

        if (jobFilter !== "all") {
            result = result.filter(a => a.job_process?.job?.id === jobFilter);
        }

        if (jobNumberFilter.trim()) {
            const q = jobNumberFilter.trim().toLowerCase();
            result = result.filter(a =>
                a.job_process?.job?.job_number?.toLowerCase().includes(q)
            );
        }

        setFilteredAssignments(result);
    }, [searchQuery, statusFilter, contributorFilter, clientFilter, jobFilter, jobNumberFilter, assignments]);

    const handleAddAssignment = () => {
        setSelectedClient("");
        setSelectedJob("");
        setSelectedJobProcess("");
        setSelectedContributors([]);
        setDescription("");
        setPriority("medium");
        setStartDate("");
        setEndDate("");
        setAttachments([]);
        setIsRevisionFlow(false);
        setAddDialogOpen(true);
    };

    const handleContributorToggle = (contributorId: string) => {
        setSelectedContributors(prev => {
            if (prev.includes(contributorId)) {
                return prev.filter(id => id !== contributorId);
            } else {
                return [...prev, contributorId];
            }
        });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            setAttachments(prev => [...prev, ...newFiles]);
        }
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const handleSaveAssignment = async () => {
        // Validate required fields
        if (!selectedJobProcess || selectedContributors.length === 0) {
            toast({
                title: "Error",
                description: "Please select a process and at least one contributor",
                variant: "destructive",
            });
            return;
        }

        if (!priority) {
            toast({
                title: "Error",
                description: "Please select a priority",
                variant: "destructive",
            });
            return;
        }

        if (!startDate) {
            toast({
                title: "Error",
                description: "Please select a start date",
                variant: "destructive",
            });
            return;
        }

        if (!endDate) {
            toast({
                title: "Error",
                description: "Please select an end date",
                variant: "destructive",
            });
            return;
        }

        if (new Date(endDate) < new Date(startDate)) {
            toast({
                title: "Error",
                description: "End date cannot be before start date",
                variant: "destructive",
            });
            return;
        }

        setSaving(true);
        try {
            let jobProcessIdToUse = selectedJobProcess;
            if (isRevisionFlow) {
                const revRes = await fetch('/api/job-processes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        is_revision: true,
                        revision_of_job_process_id: selectedJobProcess
                    })
                });
                const revData = await revRes.json();
                if (!revData.success || !revData.data?.id) {
                    throw new Error(revData.error || 'Failed to create revision');
                }
                jobProcessIdToUse = revData.data.id;
            }

            const assignmentPromises = selectedContributors.map(contributorId =>
                fetch('/api/job-process-assignments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        job_process_id: jobProcessIdToUse,
                        contributor_id: contributorId,
                        description: description || null,
                        priority: priority,
                        start_date: startDate,
                        end_date: endDate
                    })
                }).then(res => res.json())
            );

            const results = await Promise.all(assignmentPromises);
            
            const failures = results.filter(r => !r.success);
            const successes = results.filter(r => r.success);

            if (successes.length > 0) {
                toast({ 
                    title: "Success", 
                    description: isRevisionFlow 
                        ? `Revision created and ${successes.length} assignment(s) created successfully${failures.length > 0 ? `, ${failures.length} failed` : ''}` 
                        : `${successes.length} assignment(s) created successfully${failures.length > 0 ? `, ${failures.length} failed` : ''}` 
                });
                
                const res = await fetch('/api/job-process-assignments');
                const refreshedData = await res.json();
                if (refreshedData.success) {
                    setAssignments(refreshedData.data || []);
                }
                
                setAddDialogOpen(false);
            } else {
                throw new Error(failures[0]?.error || 'Failed to create assignments');
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to assign process",
                variant: "destructive",
            });
        } finally {
            setSaving(false);
        }
    };

    // Fetch comments for viewing assignment
    const fetchAssignmentComments = useCallback(async (jobProcessId: string) => {
        if (!jobProcessId) return;
        setLoadingComments(true);
        try {
            const res = await fetch(`/api/comments?job_process_id=${jobProcessId}`, {
                credentials: 'include',
            });
            const data = await res.json();
            if (data.success) {
                setComments(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching comments:', error);
        } finally {
            setLoadingComments(false);
        }
    }, []);

    // Fetch time entries for viewing assignment
    const fetchAssignmentTimeEntries = useCallback(async (jobProcessId: string) => {
        if (!jobProcessId) return;
        setLoadingTimeEntries(true);
        try {
            const res = await fetch(`/api/time-entries?job_process_id=${jobProcessId}`);
            const data = await res.json();
            if (data.success) {
                setTimeEntries(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching time entries:', error);
        } finally {
            setLoadingTimeEntries(false);
        }
    }, []);

    // View assignment details
    const handleRowClick = (assignment: Assignment) => {
        setViewingAssignment(assignment);
        setViewDialogOpen(true);
        setViewTab('details');
        // Fetch comments and time entries
        if (assignment.job_process_id) {
            fetchAssignmentComments(assignment.job_process_id);
            fetchAssignmentTimeEntries(assignment.job_process_id);
        }
    };

    // Real-time subscriptions for comments and time entries
    const handleCommentsUpdate = useCallback(() => {
        if (viewingAssignment?.job_process_id) {
            fetchAssignmentComments(viewingAssignment.job_process_id);
        }
    }, [viewingAssignment?.job_process_id, fetchAssignmentComments]);

    const handleTimeEntriesUpdate = useCallback(() => {
        if (viewingAssignment?.job_process_id && viewTab === 'time-logs') {
            fetchAssignmentTimeEntries(viewingAssignment.job_process_id);
        }
    }, [viewingAssignment?.job_process_id, viewTab, fetchAssignmentTimeEntries]);

    useCommentsRealtime(handleCommentsUpdate, viewingAssignment?.job_process_id, !!viewingAssignment?.job_process_id);
    useTimeEntriesRealtime(handleTimeEntriesUpdate, !!viewingAssignment?.job_process_id);

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'text-red-600 bg-red-50 border-red-200';
            case 'low': return 'text-gray-600 bg-gray-50 border-gray-200';
            default: return 'text-yellow-600 bg-yellow-50 border-yellow-200';
        }
    };

    const handleEditClick = (assignment: Assignment) => {
        console.log('Editing assignment:', assignment);
        setEditingAssignment(assignment);
        setEditStatus(assignment.status || "pending");
        setEditProgress(assignment.progress ?? 0);
        setEditDescription(assignment.description || "");
        setEditPriority(assignment.priority || "medium");
        setEditStartDate(assignment.start_date ? assignment.start_date.split('T')[0] : "");
        setEditEndDate(assignment.end_date ? assignment.end_date.split('T')[0] : "");
        setEditAttachments([]);
        // Load existing attachments if available
        setExistingAttachments((assignment as any).attachments || []);
        setEditDialogOpen(true);
    };

    const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setEditAttachments(prev => [...prev, ...Array.from(e.target.files!)]);
        }
    };

    const addAssignmentDropzone = useDropzone({
        onDrop: useCallback((accepted: File[]) => {
            setAttachments(prev => [...prev, ...accepted]);
        }, []),
        multiple: true,
        maxSize: 10 * 1024 * 1024,
        noClick: false,
        noKeyboard: false,
    });

    const editAssignmentDropzone = useDropzone({
        onDrop: useCallback((accepted: File[]) => {
            setEditAttachments(prev => [...prev, ...accepted]);
        }, []),
        multiple: true,
        maxSize: 10 * 1024 * 1024,
        noClick: false,
        noKeyboard: false,
    });

    const removeEditAttachment = (index: number) => {
        setEditAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const removeExistingAttachment = (index: number) => {
        setExistingAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const handleUpdateAssignment = async () => {
        if (!editingAssignment) return;

        setUpdating(true);
        try {
            const response = await fetch('/api/job-process-assignments', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    id: editingAssignment.id,
                    status: editStatus,
                    progress: editProgress,
                    description: editDescription || null,
                    priority: editPriority,
                    start_date: editStartDate || null,
                    end_date: editEndDate || null
                })
            });

            const data = await response.json();

            if (data.success) {
                toast({ title: "Success", description: "Assignment updated successfully" });

                // Update local state
                setAssignments(prev => prev.map(a => 
                    a.id === editingAssignment.id 
                        ? { ...a, status: editStatus, progress: editProgress, description: editDescription, priority: editPriority, start_date: editStartDate, end_date: editEndDate }
                        : a
                ));
                setEditDialogOpen(false);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to update assignment",
                variant: "destructive",
            });
        } finally {
            setUpdating(false);
        }
    };

    const handleDeleteAssignment = async (assignmentId: string) => {
        if (!confirm("Are you sure you want to remove this assignment?")) return;

        try {
            const response = await fetch(`/api/job-process-assignments?id=${assignmentId}`, {
                method: 'DELETE',
                credentials: 'include',
            });
            const data = await response.json();

            if (data.success) {
                toast({ title: "Success", description: "Assignment removed" });
                setAssignments(prev => prev.filter(a => a.id !== assignmentId));
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to remove assignment",
                variant: "destructive",
            });
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-500';
            case 'in_progress': return 'bg-blue-500';
            case 'blocked': return 'bg-red-500';
            default: return 'bg-gray-500';
        }
    };

    const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
        switch (status) {
            case 'completed': return 'default';
            case 'in_progress': return 'secondary';
            case 'blocked': return 'destructive';
            default: return 'outline';
        }
    };

    if (authLoading || (user && !canAssignWork)) {
        return null;
    }

    return (
        <div className="min-w-0 space-y-4 p-4 sm:p-6 lg:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold">Assigned Processes</h1>
                    <p className="text-sm text-muted-foreground">Manage process assignments to contributors</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        To let a contributor assign work: <strong>Users → Contributors</strong> → Edit contributor → enable <strong>Can assign work</strong>.
                    </p>
                </div>
                <Button onClick={handleAddAssignment} size="sm" className="w-full sm:w-auto">
                    <Plus className="mr-1.5 h-4 w-4" />
                    New Assignment
                </Button>
            </div>

            <Card>
                <CardHeader className="py-3 px-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Users className="h-4 w-4" />
                            Process Assignments
                        </CardTitle>
                    </div>
                    {/* Filters: Search, Status, Contributor, Client, Job, Job # */}
                    <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Filter className="h-3.5 w-3.5" />
                            Filters
                        </p>
                        <div className="flex flex-wrap items-end gap-2">
                            <div className="relative min-w-[140px] w-full sm:w-auto">
                                <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search..."
                                    className="pl-7 h-8 w-full min-w-0 text-sm"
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
                                    {contributors.map(c => (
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
                                    {clients.map(c => (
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
                                    {jobsForFilter.map(j => (
                                        <SelectItem key={j.id} value={j.id}>
                                            {j.job_number ? `${j.job_number} · ` : ''}{j.job_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <div className="flex flex-col gap-1">
                                <Label htmlFor="job-number-filter" className="text-xs text-muted-foreground">Job #</Label>
                                <Input
                                    id="job-number-filter"
                                    placeholder="e.g. 001-02-2026"
                                    className="w-full sm:w-[120px] h-8 text-sm font-mono"
                                    value={jobNumberFilter}
                                    onChange={(e) => setJobNumberFilter(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center py-6">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredAssignments.length === 0 ? (
                        <div className="text-center py-8">
                            <div className="flex flex-col items-center gap-3">
                                <div className="rounded-full bg-muted p-3">
                                    <Users className="h-6 w-6 text-muted-foreground" />
                                </div>
                                <div>
                                    <h3 className="font-semibold">No Assignments Found</h3>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        {searchQuery || statusFilter !== "all" || contributorFilter !== "all" || clientFilter !== "all" || jobFilter !== "all" || jobNumberFilter.trim()
                                            ? "No assignments match your filters."
                                            : "Click 'New Assignment' to assign a process."}
                                    </p>
                                </div>
                                {!searchQuery && statusFilter === "all" && contributorFilter === "all" && clientFilter === "all" && jobFilter === "all" && !jobNumberFilter.trim() && (
                                    <Button onClick={handleAddAssignment} size="sm" className="mt-1">
                                        <Plus className="h-4 w-4 mr-1.5" />
                                        New Assignment
                                    </Button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="min-w-0 overflow-x-auto rounded-md border">
                            <Table className="w-full min-w-0 table-fixed">
                                <TableHeader>
                                    <TableRow className="text-xs">
                                        <TableHead className="w-[12%] min-w-0 px-2 py-2 whitespace-nowrap">Contributor</TableHead>
                                        <TableHead className="w-[8%] min-w-0 px-2 py-2 whitespace-nowrap">Job #</TableHead>
                                        <TableHead className="w-[18%] min-w-0 px-2 py-2 whitespace-nowrap">Client / Job</TableHead>
                                        <TableHead className="w-[12%] min-w-0 px-2 py-2 whitespace-nowrap">Process</TableHead>
                                        <TableHead className="w-[10%] min-w-0 px-2 py-2 whitespace-nowrap">Assigned by</TableHead>
                                        <TableHead className="w-[7%] min-w-0 px-1 py-2 text-center whitespace-nowrap">Priority</TableHead>
                                        <TableHead className="w-[9%] min-w-0 px-1 py-2 text-center whitespace-nowrap">Status</TableHead>
                                        <TableHead className="w-[12%] min-w-0 px-1 py-2 text-center whitespace-nowrap">Progress</TableHead>
                                        <TableHead className="w-[10%] min-w-0 px-1 py-2 text-center whitespace-nowrap">Dates</TableHead>
                                        <TableHead className="w-[10%] min-w-0 px-1 py-2 text-right whitespace-nowrap">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredAssignments.map((assignment) => (
                                        <TableRow 
                                            key={assignment.id}
                                            className="cursor-pointer hover:bg-pink-50/40 dark:hover:bg-pink-950/20 transition-colors text-sm"
                                            onClick={() => handleRowClick(assignment)}
                                        >
                                            <TableCell className="max-w-0 py-2 px-2 font-medium" title={assignment.contributor?.full_name || undefined}>
                                                <div className="flex items-center gap-2">
                                                    <Avatar className="h-6 w-6 shrink-0">
                                                        <AvatarFallback
                                                            className={cn(
                                                                "text-[10px] font-semibold",
                                                                getAvatarColor(assignment.contributor?.full_name || "")
                                                            )}
                                                        >
                                                            {getInitials(assignment.contributor?.full_name || "")}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <span className="block truncate">{assignment.contributor?.full_name || "-"}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
                                                {assignment.job_process?.job?.job_number || '-'}
                                            </TableCell>
                                            <TableCell className="py-2 px-3">
                                                <div className="flex flex-col">
                                                    <span className="text-xs text-muted-foreground">{assignment.job_process?.job?.client?.company_name || '-'}</span>
                                                    <span className="font-medium truncate max-w-[160px]" title={assignment.job_process?.job?.job_name}>
                                                        {assignment.job_process?.job?.job_name || '-'}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-2 px-3">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="truncate max-w-[140px]" title={getJobProcessDisplayName(assignment.job_process?.process?.name ?? "-", { isRevision: assignment.job_process?.is_revision, revisionNumber: assignment.job_process?.revision_number })}>
                                                        {getJobProcessDisplayName(assignment.job_process?.process?.name ?? "-", { isRevision: assignment.job_process?.is_revision, revisionNumber: assignment.job_process?.revision_number })}
                                                    </span>
                                                    {assignment.job_process?.is_revision && (
                                                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">R{assignment.job_process?.revision_number || ''}</Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-sm">
                                                <span className="text-muted-foreground">
                                                    {(assignment as any).assigned_by_name ? (
                                                        (assignment as any).assigned_by_name
                                                    ) : (
                                                        <span className="italic">Admin</span>
                                                    )}
                                                </span>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-center">
                                                <Badge
                                                    variant={(assignment as any).priority === 'high' ? 'destructive' : (assignment as any).priority === 'low' ? 'secondary' : 'outline'}
                                                    className="capitalize text-[10px] px-1.5 py-0 h-5"
                                                >
                                                    {(assignment as any).priority || 'Med'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-center">
                                                <Badge variant={getStatusBadgeVariant(assignment.status)} className="capitalize text-[10px] px-1.5 py-0 h-5">
                                                    {assignment.status === 'in_progress' ? 'Active' : assignment.status === 'completed' ? 'Done' : assignment.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <div className="h-1.5 w-12 bg-muted rounded-full overflow-hidden">
                                                        <div 
                                                            className="h-full bg-primary transition-all" 
                                                            style={{ width: `${assignment.progress}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-xs text-muted-foreground w-7">{assignment.progress}%</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-2 px-3 text-center">
                                                <div className="flex flex-col text-xs">
                                                    <span>{assignment.start_date ? new Date(assignment.start_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '-'}</span>
                                                    <span className="text-muted-foreground">{assignment.end_date ? new Date(assignment.end_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '-'}</span>
                                                </div>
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

            {/* Add Process Assignment Dialog */}
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
                <DialogContent className="max-w-xl max-h-[90vh] flex flex-col p-0 gap-0">
                    <div className="px-6 pt-6 pb-2">
                        <DialogHeader>
                            <DialogTitle className="text-xl">Assign Process</DialogTitle>
                            <DialogDescription className="text-sm mt-1">
                                Choose the job and process, then assign to contributors.
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <ScrollArea className="flex-1 px-6 overflow-y-auto">
                        <div className="space-y-5 pb-6 pr-4">
                            {/* 1. Job & client */}
                            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                <div className="flex items-center gap-2">
                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-medium">Job</span>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="client" className="text-xs font-medium text-muted-foreground">Client</Label>
                                        <Select value={selectedClient} onValueChange={(value) => {
                                            setSelectedClient(value);
                                            setSelectedJob("");
                                            setSelectedJobProcess("");
                                            setJobProcesses([]);
                                        }}>
                                            <SelectTrigger id="client" className="h-9">
                                                <SelectValue placeholder="Select client" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {clients.map((client) => (
                                                    <SelectItem key={client.id} value={client.id}>
                                                        {client.company_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="job" className="text-xs font-medium text-muted-foreground">Job</Label>
                                        <Select
                                            value={selectedJob}
                                            onValueChange={(value) => { setSelectedJob(value); setSelectedJobProcess(""); }}
                                            disabled={!selectedClient}
                                        >
                                            <SelectTrigger id="job" className="h-9">
                                                <SelectValue placeholder={selectedClient ? "Select job" : "Select client first"} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {filteredJobs.map((job) => (
                                                    <SelectItem key={job.id} value={job.id}>
                                                        {job.job_number} — {job.job_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {selectedClient && filteredJobs.length === 0 && (
                                            <p className="text-xs text-amber-600">No jobs for this client.</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* 2. Type + process */}
                            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                <div className="flex items-center gap-2">
                                    <CheckSquare className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-medium">Process</span>
                                </div>
                                <div className="space-y-2">
                                    <span className="text-xs font-medium text-muted-foreground">Type</span>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setIsRevisionFlow(false)}
                                            className={cn(
                                                "flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors",
                                                !isRevisionFlow
                                                    ? "border-primary bg-primary/5 text-foreground"
                                                    : "border-border bg-background hover:bg-muted/50"
                                            )}
                                        >
                                            <span className="text-sm font-medium">New work</span>
                                            <span className="text-xs text-muted-foreground">Assign a process as usual</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setIsRevisionFlow(true); setSelectedJobProcess(""); }}
                                            className={cn(
                                                "flex flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors",
                                                isRevisionFlow
                                                    ? "border-primary bg-primary/5 text-foreground"
                                                    : "border-border bg-background hover:bg-muted/50"
                                            )}
                                        >
                                            <span className="text-sm font-medium">Revision</span>
                                            <span className="text-xs text-muted-foreground">Re-do a submitted process</span>
                                        </button>
                                    </div>
                                    {isRevisionFlow && (
                                        <p className="text-xs text-muted-foreground">Only processes that a contributor has already submitted can be revised.</p>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="process" className="text-xs font-medium text-muted-foreground">
                                        {isRevisionFlow ? "Which process to revise?" : "Process"}
                                    </Label>
                                    <Select
                                        value={selectedJobProcess}
                                        onValueChange={setSelectedJobProcess}
                                        disabled={!selectedJob}
                                    >
                                        <SelectTrigger id="process" className="h-9">
                                            <SelectValue
                                                placeholder={
                                                    !selectedJob
                                                        ? "Select a job first"
                                                        : isRevisionFlow
                                                            ? "Choose process to revise"
                                                            : "Choose process"
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(isRevisionFlow
                                                ? jobProcesses.filter((jp) =>
                                                    (jp.assignments ?? []).some((a: { status?: string }) => a.status === "completed")
                                                )
                                                : jobProcesses
                                            ).map((jp) => (
                                                <SelectItem key={jp.id} value={jp.id}>
                                                    {jp.process?.sequence_number}. {getJobProcessDisplayName(jp.process?.name ?? "Process", { isRevision: jp.is_revision, revisionNumber: jp.revision_number })}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {selectedJob && jobProcesses.length === 0 && (
                                        <p className="text-xs text-amber-600">
                                            No processes in this job.{isRevisionFlow ? " Add and complete a process before revising." : ""}
                                        </p>
                                    )}
                                    {selectedJob && isRevisionFlow && jobProcesses.length > 0 && jobProcesses.filter((jp) => (jp.assignments ?? []).some((a: { status?: string }) => a.status === "completed")).length === 0 && (
                                        <p className="text-xs text-amber-600">No submitted processes yet. A contributor must submit a process before you can create a revision.</p>
                                    )}
                                </div>
                            </div>

                            {/* 3. Contributors */}
                            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                                <div className="flex items-center gap-2">
                                    <Users className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-medium">Assign to</span>
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-medium text-muted-foreground">Contributors</Label>
                                    <div className="rounded-md border bg-background p-2 max-h-[140px] overflow-y-auto space-y-1">
                                        {contributors.length === 0 ? (
                                            <p className="text-sm text-muted-foreground text-center py-6">No contributors available.</p>
                                        ) : (
                                            contributors.map((contributor) => (
                                                <label
                                                    key={contributor.id}
                                                    className={cn(
                                                        "flex items-center gap-3 rounded-md px-2 py-1.5 cursor-pointer transition-colors",
                                                        selectedContributors.includes(contributor.id) ? "bg-primary/10" : "hover:bg-muted/50"
                                                    )}
                                                >
                                                    <Checkbox
                                                        checked={selectedContributors.includes(contributor.id)}
                                                        onCheckedChange={() => handleContributorToggle(contributor.id)}
                                                    />
                                                    <span className="text-sm font-medium flex-1 truncate">{contributor.full_name}</span>
                                                    <span className="text-xs text-muted-foreground truncate max-w-[140px]">{contributor.email}</span>
                                                </label>
                                            ))
                                        )}
                                    </div>
                                    {selectedContributors.length > 0 && (
                                        <p className="text-xs text-muted-foreground">{selectedContributors.length} selected</p>
                                    )}
                                </div>
                            </div>

                            {/* 4. Details */}
                            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
                                <div className="flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-medium">Details</span>
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="priority" className="text-xs font-medium text-muted-foreground">Priority</Label>
                                        <Select value={priority} onValueChange={setPriority}>
                                            <SelectTrigger id="priority" className="h-9">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="low">Low</SelectItem>
                                                <SelectItem value="medium">Medium</SelectItem>
                                                <SelectItem value="high">High</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="start_date" className="text-xs font-medium text-muted-foreground">Start date</Label>
                                        <Input
                                            id="start_date"
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            className="h-9"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="end_date" className="text-xs font-medium text-muted-foreground">End date</Label>
                                        <Input
                                            id="end_date"
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => setEndDate(e.target.value)}
                                            min={startDate}
                                            className="h-9"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="description" className="text-xs font-medium text-muted-foreground">Notes (optional)</Label>
                                    <Textarea
                                        id="description"
                                        placeholder="Instructions or context for this assignment..."
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        rows={2}
                                        className="resize-none text-sm"
                                    />
                                </div>
                            </div>

                            {/* 5. Attachments */}
                            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                                <div className="flex items-center gap-2">
                                    <Paperclip className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-medium">Attachments (optional)</span>
                                </div>
                                <div
                                    {...addAssignmentDropzone.getRootProps()}
                                    className={cn(
                                        "flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-4 px-4 transition-colors cursor-pointer",
                                        addAssignmentDropzone.isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/40"
                                    )}
                                >
                                    <input {...addAssignmentDropzone.getInputProps()} />
                                    <Upload className="h-6 w-6 text-muted-foreground mb-1" />
                                    <span className="text-xs text-muted-foreground">
                                        {addAssignmentDropzone.isDragActive ? "Drop files here..." : "Drag & drop or click to add files"}
                                    </span>
                                </div>
                                {attachments.length > 0 && (
                                    <div className="space-y-1">
                                        {attachments.map((file, index) => (
                                            <div key={index} className="flex items-center justify-between gap-2 rounded-md bg-background border px-2 py-1.5 text-sm">
                                                <span className="truncate min-w-0">{file.name}</span>
                                                <Button type="button" size="icon" variant="ghost" className="h-6 w-6 shrink-0" onClick={() => removeAttachment(index)}>
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="border-t px-6 py-4 bg-muted/20 gap-2">
                        <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSaveAssignment}
                            disabled={
                                !selectedJobProcess ||
                                selectedContributors.length === 0 ||
                                !priority ||
                                !startDate ||
                                !endDate ||
                                saving
                            }
                        >
                            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                            Assign Process
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Process Assignment Dialog */}
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Process Assignment</DialogTitle>
                        <DialogDescription>
                            Update assignment for <strong>{editingAssignment?.contributor?.full_name}</strong>
                            {editingAssignment?.job_process?.process?.name && (
                                <span className="block mt-1">
                                    Process: <strong>{getJobProcessDisplayName(editingAssignment.job_process.process.name, { isRevision: editingAssignment.job_process.is_revision, revisionNumber: editingAssignment.job_process.revision_number })}</strong>
                                </span>
                            )}
                            {editingAssignment?.job_process?.job?.job_name && (
                                <span className="block">
                                    Job: <strong>{editingAssignment.job_process.job.job_name}</strong>
                                </span>
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        {/* Status */}
                        <div className="grid gap-2">
                            <Label htmlFor="edit_status">Status</Label>
                            <Select value={editStatus} onValueChange={setEditStatus}>
                                <SelectTrigger id="edit_status">
                                    <SelectValue placeholder="Select status..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="blocked">Blocked</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Progress */}
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="edit_progress">Progress</Label>
                                <span className="text-sm text-muted-foreground">{editProgress}%</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <Slider
                                    id="edit_progress"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={[editProgress]}
                                    onValueChange={(value) => setEditProgress(value[0])}
                                    className="flex-1"
                                />
                                <Input 
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={editProgress}
                                    onChange={(e) => setEditProgress(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                                    className="w-16 text-center"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div className="grid gap-2">
                            <Label htmlFor="edit_description">Description</Label>
                            <Textarea
                                id="edit_description"
                                placeholder="Add any notes or instructions..."
                                value={editDescription}
                                onChange={(e) => setEditDescription(e.target.value)}
                                rows={3}
                            />
                        </div>

                        {/* Priority */}
                        <div className="grid gap-2">
                            <Label htmlFor="edit_priority">Priority</Label>
                            <Select value={editPriority} onValueChange={setEditPriority}>
                                <SelectTrigger id="edit_priority">
                                    <SelectValue placeholder="Select priority..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    <SelectItem value="medium">Medium</SelectItem>
                                    <SelectItem value="high">High</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Date Fields */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="edit_start_date">Start Date</Label>
                                <Input
                                    id="edit_start_date"
                                    type="date"
                                    value={editStartDate}
                                    onChange={(e) => setEditStartDate(e.target.value)}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="edit_end_date">End Date</Label>
                                <Input
                                    id="edit_end_date"
                                    type="date"
                                    value={editEndDate}
                                    onChange={(e) => setEditEndDate(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Attachments */}
                        <div className="grid gap-2">
                            <Label>Attachments</Label>
                            
                            {/* Existing Attachments */}
                            {existingAttachments.length > 0 && (
                                <div className="space-y-2 mb-2">
                                    <p className="text-xs text-muted-foreground">Existing files:</p>
                                    {existingAttachments.map((file, index) => (
                                        <div key={`existing-${index}`} className="flex items-center justify-between p-2 bg-muted rounded-md">
                                            <div className="flex items-center gap-2">
                                                <FileIcon className="h-4 w-4 text-blue-500" />
                                                <a 
                                                    href={file.url} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="text-sm text-blue-600 hover:underline truncate max-w-[250px]"
                                                >
                                                    {file.name}
                                                </a>
                                            </div>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-6 w-6 text-destructive"
                                                onClick={() => removeExistingAttachment(index)}
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            
                            {/* Upload New Attachments - drag & drop */}
                            <div
                                {...editAssignmentDropzone.getRootProps()}
                                className={cn(
                                    "border-2 border-dashed rounded-md p-4 cursor-pointer transition-colors",
                                    editAssignmentDropzone.isDragActive ? "border-primary bg-primary/5" : "hover:border-primary/50"
                                )}
                            >
                                <input {...editAssignmentDropzone.getInputProps()} />
                                <div className="flex flex-col items-center gap-2">
                                    <Upload className="h-6 w-6 text-muted-foreground" />
                                    <p className="text-sm text-muted-foreground">
                                        {editAssignmentDropzone.isDragActive ? "Drop files here..." : "Drag & drop or click to add new attachments"}
                                    </p>
                                </div>
                            </div>
                            
                            {/* New Attachments Preview */}
                            {editAttachments.length > 0 && (
                                <div className="space-y-2 mt-2">
                                    <p className="text-xs text-muted-foreground">New files to upload:</p>
                                    {editAttachments.map((file, index) => (
                                        <div key={`new-${index}`} className="flex items-center justify-between p-2 bg-green-50 border border-green-200 rounded-md">
                                            <div className="flex items-center gap-2">
                                                <FileIcon className="h-4 w-4 text-green-600" />
                                                <span className="text-sm truncate max-w-[200px]">{file.name}</span>
                                                <span className="text-xs text-muted-foreground">
                                                    ({(file.size / 1024).toFixed(1)} KB)
                                                </span>
                                            </div>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-6 w-6 text-destructive"
                                                onClick={() => removeEditAttachment(index)}
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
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

            {/* View Assigned Process Details Dialog */}
            <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
                <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col p-0">
                    {/* Header */}
                    <div className="px-6 pt-6 pb-4 border-b bg-muted/30">
                        <DialogTitle className="text-xl font-semibold mb-1">
                            {viewingAssignment?.job_process?.process?.name || 'Process Details'}
                            {viewingAssignment?.job_process?.is_revision && (
                                <Badge variant="secondary" className="ml-2 text-xs align-middle">Revision {viewingAssignment?.job_process?.revision_number}</Badge>
                            )}
                        </DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            {viewingAssignment?.job_process?.job?.job_name} • {viewingAssignment?.job_process?.job?.client?.company_name}
                        </DialogDescription>
                    </div>

                    {viewingAssignment && (
                        <div className="flex-1 overflow-hidden flex flex-col">
                            <Tabs value={viewTab} onValueChange={(v) => setViewTab(v as any)} className="flex-1 flex flex-col overflow-hidden">
                                <div className="px-6 pt-4 pb-2">
                                    <TabsList className="grid w-full grid-cols-3 h-10">
                                        <TabsTrigger value="details" className="text-sm">Details</TabsTrigger>
                                        <TabsTrigger value="comments" className="gap-1.5 text-sm">
                                            <MessageSquare className="h-3.5 w-3.5" />
                                            Comments <span className="text-muted-foreground ml-0.5">{comments.length}</span>
                                        </TabsTrigger>
                                        <TabsTrigger value="time-logs" className="gap-1.5 text-sm">
                                            <History className="h-3.5 w-3.5" />
                                            Time Logs <span className="text-muted-foreground ml-0.5">{timeEntries.length}</span>
                                        </TabsTrigger>
                                    </TabsList>
                                </div>

                                <TabsContent value="details" className="flex-1 overflow-y-auto mt-0 px-6 pb-6">
                                    <div className="space-y-6 pt-4">
                                        
                                        {/* Contributor Card */}
                                        <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/40">
                                            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                                <span className="text-lg font-semibold text-primary">
                                                    {viewingAssignment.contributor?.full_name?.charAt(0) || '?'}
                                                </span>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-base">{viewingAssignment.contributor?.full_name || 'Unknown'}</p>
                                                <p className="text-sm text-muted-foreground truncate">{viewingAssignment.contributor?.email || ''}</p>
                                            </div>
                                        </div>

                                        {/* Status & Progress Row */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-4 rounded-lg border">
                                                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Status</p>
                                                <Badge 
                                                    variant={viewingAssignment?.status === 'completed' ? 'default' : viewingAssignment?.status === 'in_progress' ? 'secondary' : 'outline'}
                                                    className="capitalize text-sm"
                                                >
                                                    {viewingAssignment?.status?.replace('_', ' ') || 'pending'}
                                                </Badge>
                                            </div>
                                            <div className="p-4 rounded-lg border">
                                                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Progress</p>
                                                <div className="flex items-center gap-3">
                                                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                                        <div 
                                                            className="h-full bg-primary transition-all rounded-full" 
                                                            style={{ width: `${viewingAssignment.progress ?? 0}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-sm font-semibold w-10 text-right">{viewingAssignment.progress ?? 0}%</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Info List */}
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between py-2 border-b">
                                                <span className="text-sm text-muted-foreground">Job Number</span>
                                                <span className="text-sm font-medium">{viewingAssignment.job_process?.job?.job_number || '-'}</span>
                                            </div>
                                            <div className="flex items-center justify-between py-2 border-b">
                                                <span className="text-sm text-muted-foreground">Priority</span>
                                                <Badge 
                                                    variant={(viewingAssignment as any).priority === 'high' ? 'destructive' : (viewingAssignment as any).priority === 'low' ? 'secondary' : 'outline'}
                                                    className="capitalize text-xs"
                                                >
                                                    {(viewingAssignment as any).priority || 'medium'}
                                                </Badge>
                                            </div>
                                            <div className="flex items-center justify-between py-2 border-b">
                                                <span className="text-sm text-muted-foreground">Start Date</span>
                                                <span className="text-sm font-medium">
                                                    {viewingAssignment.start_date 
                                                        ? new Date(viewingAssignment.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                                                        : '-'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between py-2 border-b">
                                                <span className="text-sm text-muted-foreground">End Date</span>
                                                <span className="text-sm font-medium">
                                                    {viewingAssignment.end_date 
                                                        ? new Date(viewingAssignment.end_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                                                        : '-'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between py-2">
                                                <span className="text-sm text-muted-foreground">Created</span>
                                                <span className="text-sm font-medium">
                                                    {viewingAssignment.created_at 
                                                        ? new Date(viewingAssignment.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                                                        : '-'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Description */}
                                        {viewingAssignment.description && (
                                            <div>
                                                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Notes</p>
                                                <p className="text-sm bg-muted/40 rounded-lg p-4 leading-relaxed">{viewingAssignment.description}</p>
                                            </div>
                                        )}

                                        {/* Attachments */}
                                        {(viewingAssignment as any).attachments && (viewingAssignment as any).attachments.length > 0 && (
                                            <div>
                                                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Attachments</p>
                                                <div className="flex flex-wrap gap-2">
                                                    {(viewingAssignment as any).attachments.map((file: any, index: number) => (
                                                        <a 
                                                            key={index}
                                                            href={file.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-2 text-sm bg-muted/40 hover:bg-muted/60 px-3 py-2 rounded-lg transition-colors"
                                                        >
                                                            <Paperclip className="h-4 w-4 text-muted-foreground" />
                                                            {file.name}
                                                        </a>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Completed Process Attachments & Notes */}
                                        {viewingAssignment.status === 'completed' && (
                                            ((viewingAssignment as any).completion_notes || 
                                             ((viewingAssignment as any).completion_attachments && 
                                              Array.isArray((viewingAssignment as any).completion_attachments) && 
                                              (viewingAssignment as any).completion_attachments.length > 0)) && (
                                                <>
                                                    <Separator className="my-4" />
                                                    <div>
                                                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                                                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                                                            Completion Details
                                                        </p>
                                                        
                                                        {/* Completion Notes */}
                                                        {(viewingAssignment as any).completion_notes && (
                                                            <div className="mb-4">
                                                                <p className="text-xs text-muted-foreground mb-2">Completion Notes</p>
                                                                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-lg p-4">
                                                                    <p className="text-sm">{((viewingAssignment as any).completion_notes)}</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {/* Completion Attachments */}
                                                        {(viewingAssignment as any).completion_attachments && 
                                                         Array.isArray((viewingAssignment as any).completion_attachments) && 
                                                         (viewingAssignment as any).completion_attachments.length > 0 && (
                                                            <div>
                                                                <p className="text-xs text-muted-foreground mb-2">Completion Attachments</p>
                                                                <div className="flex flex-wrap gap-2">
                                                                    {(viewingAssignment as any).completion_attachments.map((path: string, index: number) => {
                                                                        const fileName = path.split('/').pop() || `attachment-${index}`;
                                                                        const fileUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/attachments/${path}`;
                                                                        return (
                                                                            <a 
                                                                                key={index}
                                                                                href={fileUrl}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="inline-flex items-center gap-2 text-sm bg-green-50 dark:bg-green-950/20 hover:bg-green-100 dark:hover:bg-green-950/30 border border-green-200 dark:border-green-900/30 px-3 py-2 rounded-lg transition-colors"
                                                                            >
                                                                                <Paperclip className="h-4 w-4 text-green-600 dark:text-green-400" />
                                                                                {fileName}
                                                                                <Download className="h-3 w-3 text-muted-foreground" />
                                                                            </a>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </>
                                            )
                                        )}
                                    </div>
                                </TabsContent>

                                <TabsContent value="comments" className="flex-1 overflow-y-auto px-6 pb-6">
                                    <CommentSection jobProcessId={viewingAssignment.job_process_id} />
                                </TabsContent>

                                <TabsContent value="time-logs" className="flex-1 overflow-y-auto px-6 pb-6">
                                    <div className="space-y-4">
                                            {loadingTimeEntries ? (
                                                <div className="flex items-center justify-center py-8">
                                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                </div>
                                            ) : timeEntries.length === 0 ? (
                                                <div className="text-center py-8 text-muted-foreground">
                                                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                                    <p className="text-sm">No time entries yet</p>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {timeEntries.map((entry) => {
                                                        const startDate = new Date(entry.start_time);
                                                        const endDate = entry.end_time ? new Date(entry.end_time) : null;
                                                        const formattedDate = startDate.toLocaleDateString('en-US', { 
                                                            month: 'short', 
                                                            day: 'numeric',
                                                            year: startDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
                                                        });
                                                        const formattedStartTime = startDate.toLocaleTimeString('en-US', { 
                                                            hour: 'numeric', 
                                                            minute: '2-digit',
                                                            hour12: true
                                                        });
                                                        const formattedEndTime = endDate?.toLocaleTimeString('en-US', { 
                                                            hour: 'numeric', 
                                                            minute: '2-digit',
                                                            hour12: true
                                                        });
                                                        const durationMinutes = entry.duration_minutes || 0;
                                                        const hours = Math.floor(durationMinutes / 60);
                                                        const minutes = durationMinutes % 60;
                                                        const hourlyRate = entry.employee?.hourly_rate || 0;
                                                        const cost = hourlyRate && durationMinutes ? (durationMinutes / 60) * hourlyRate : 0;

                                                        return (
                                                            <Card key={entry.id} className="p-4">
                                                                <div className="flex items-start justify-between">
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center gap-2 mb-2">
                                                                            <Clock className="h-4 w-4 text-muted-foreground" />
                                                                            <span className="font-medium text-sm">
                                                                                {formattedDate} • {formattedStartTime} - {endDate ? formattedEndTime : 'Ongoing'}
                                                                            </span>
                                                                        </div>
                                                                        {entry.employee?.full_name && (
                                                                            <div className="flex items-center gap-2 mb-2 text-sm text-muted-foreground">
                                                                                <User className="h-3 w-3" />
                                                                                {entry.employee.full_name}
                                                                                {hourlyRate > 0 && (
                                                                                    <span className="ml-2 text-xs">• ₹{hourlyRate.toFixed(2)}/hr</span>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                        {entry.notes && (
                                                                            <p className="text-sm text-muted-foreground mb-2">{entry.notes}</p>
                                                                        )}
                                                                        {entry.attachments && entry.attachments.length > 0 && (
                                                                            <div className="flex flex-wrap gap-2 mt-2">
                                                                                {entry.attachments.map((att: string, idx: number) => {
                                                                                    const fileUrl = att.startsWith('http')
                                                                                        ? att
                                                                                        : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/attachments/${att}`;
                                                                                    const fileName = att.split('/').pop() || `Attachment ${idx + 1}`;
                                                                                    return (
                                                                                        <a
                                                                                            key={idx}
                                                                                            href={fileUrl}
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            className="text-xs text-primary hover:underline flex items-center gap-1"
                                                                                        >
                                                                                            <FileIcon className="h-3 w-3" />
                                                                                            {fileName}
                                                                                        </a>
                                                                                    );
                                                                                })}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <div className="ml-4 flex flex-col items-end gap-1">
                                                                        <Badge variant="outline">
                                                                            {hours > 0 ? `${hours}h ` : ''}{minutes}m
                                                                        </Badge>
                                                                        {cost > 0 && (
                                                                            <Badge variant="default" className="font-semibold">
                                                                                ₹{cost.toFixed(2)}
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </Card>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    )}

                    <DialogFooter className="gap-2 mt-4">
                        <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
                            Close
                        </Button>
                        <Button onClick={() => {
                            setViewDialogOpen(false);
                            if (viewingAssignment) handleEditClick(viewingAssignment);
                        }}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
