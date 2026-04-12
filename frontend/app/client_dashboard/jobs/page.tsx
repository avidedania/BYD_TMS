"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Briefcase, Building2, Calendar, Clock, ChevronRight, Search, FileText, MessageSquare, History, User, Users, CheckCircle2, Circle, AlertTriangle, Paperclip, Download, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useJobsRealtime, useJobProcessesRealtime, useCommentsRealtime, useTimeEntriesRealtime } from "@/hooks/use-realtime-subscription";
import { cn } from "@/lib/utils";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { toast } from "sonner";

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

interface JobProcess {
    id: string;
    job_id: string;
    status: string;
    is_revision?: boolean;
    revision_number?: number | null;
    process?: {
        id: string;
        name: string;
        description?: string;
        sequence_number: number;
    };
    assignments?: Array<{
        id: string;
        contributor_id: string;
        status: string;
        priority?: string;
        description?: string;
        start_date?: string;
        end_date?: string;
        completion_notes?: string | null;
        completion_attachments?: string[] | null;
        contributor?: {
            id: string;
            full_name?: string;
            email?: string;
        };
    }>;
}

interface Comment {
    id: string;
    content?: string;
    comment_text?: string;
    created_at: string;
    user_id: string;
    user_name?: string;
}

export default function ClientJobsPage() {
    const { user, loading: authLoading } = useAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [jobProcesses, setJobProcesses] = useState<JobProcess[]>([]);
    const [loadingProcesses, setLoadingProcesses] = useState(false);
    const [selectedProcess, setSelectedProcess] = useState<JobProcess | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [jobStatusFilter, setJobStatusFilter] = useState<string>("all");
    const [processStatusFilter, setProcessStatusFilter] = useState<string>("all");
    const [processSearchQuery, setProcessSearchQuery] = useState("");
    const [comments, setComments] = useState<Comment[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [newComment, setNewComment] = useState("");
    const [sendingComment, setSendingComment] = useState(false);
    const [timeEntries, setTimeEntries] = useState<any[]>([]);
    const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);
    const [viewMode, setViewMode] = useState<'details' | 'time-logs'>('details');

    useEffect(() => {
        if (!authLoading && user) {
            fetchJobs();
        }
    }, [user, authLoading]);

    const fetchJobs = useCallback(async () => {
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
    }, [user]);

    const fetchJobProcesses = useCallback(async (jobId: string) => {
        setLoadingProcesses(true);
        try {
            const response = await fetch(`/api/job-processes?job_id=${jobId}`);
            const data = await response.json();

            if (data.success) {
                setJobProcesses(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching job processes:', error);
            toast.error("Failed to load processes");
        } finally {
            setLoadingProcesses(false);
        }
    }, []);

    const fetchComments = useCallback(async (processId: string) => {
        setLoadingComments(true);
        try {
            const res = await fetch(`/api/comments?job_process_id=${processId}`, {
                credentials: 'include',
            });
            const data = await res.json();
            if (data.success) {
                setComments(data.data || []);
            } else {
                console.error('Error fetching comments:', data.error);
                toast.error(data.error || "Failed to load comments");
            }
        } catch (error) {
            console.error('Error fetching comments:', error);
            toast.error("Failed to load comments");
        } finally {
            setLoadingComments(false);
        }
    }, []);

    const fetchTimeEntries = useCallback(async (processId: string) => {
        setLoadingTimeEntries(true);
        try {
            const res = await fetch(`/api/time-entries?job_process_id=${processId}`);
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

    // Real-time subscriptions
    useJobsRealtime(fetchJobs, !!user);
    useJobProcessesRealtime(() => {
        if (selectedJob?.id) {
            fetchJobProcesses(selectedJob.id);
        }
    }, !!selectedJob?.id);

    const handleCommentsUpdate = useCallback(() => {
        if (selectedProcess?.id) {
            fetchComments(selectedProcess.id);
        }
    }, [selectedProcess?.id, fetchComments]);

    const handleTimeEntriesUpdate = useCallback(() => {
        if (selectedProcess?.id && viewMode === 'time-logs') {
            fetchTimeEntries(selectedProcess.id);
        }
    }, [selectedProcess?.id, viewMode, fetchTimeEntries]);

    useCommentsRealtime(handleCommentsUpdate, selectedProcess?.id, !!selectedProcess?.id);
    useTimeEntriesRealtime(handleTimeEntriesUpdate, !!user);

    // Fetch processes when job is selected
    useEffect(() => {
        if (selectedJob?.id) {
            fetchJobProcesses(selectedJob.id);
            setSelectedProcess(null); // Reset selected process
        }
    }, [selectedJob?.id, fetchJobProcesses]);

    // Fetch comments when process is selected
    useEffect(() => {
        if (selectedProcess?.id) {
            fetchComments(selectedProcess.id);
            setViewMode('details');
        }
    }, [selectedProcess?.id, fetchComments]);

    // Fetch time entries when switching to time-logs view
    useEffect(() => {
        if (viewMode === 'time-logs' && selectedProcess?.id) {
            fetchTimeEntries(selectedProcess.id);
        }
    }, [viewMode, selectedProcess?.id, fetchTimeEntries]);

    const handleSendComment = async () => {
        if (!newComment.trim() || !selectedProcess || !user?.id) return;
        
        setSendingComment(true);
        try {
            const res = await fetch('/api/comments', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'x-user-id': user.id
                },
                credentials: 'include',
                body: JSON.stringify({
                    job_process_id: selectedProcess.id,
                    comment_text: newComment
                })
            });
            
            const data = await res.json();
            if (data.success) {
                setNewComment("");
                toast.success("Comment added");
                // Refresh comments from server to ensure consistency
                if (selectedProcess?.id) {
                    await fetchComments(selectedProcess.id);
                }
            } else {
                console.error('Comment API error:', data.error);
                toast.error(data.error || "Failed to send comment");
            }
        } catch (error) {
            console.error('Error sending comment:', error);
            toast.error("Failed to send comment");
        } finally {
            setSendingComment(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800';
            case 'active': return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800';
            case 'in_progress': return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800';
            case 'on_hold': return 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/20 dark:text-yellow-400 dark:border-yellow-800';
            case 'cancelled': return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800';
            default: return 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-800/50 dark:text-gray-400 dark:border-gray-700';
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <CheckCircle2 className="h-4 w-4 text-green-500" />;
            case 'in_progress':
                return <Circle className="h-4 w-4 text-blue-500 fill-blue-200" />;
            default:
                return <Circle className="h-4 w-4 text-gray-400" />;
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

    const formatDateTime = (dateString?: string) => {
        if (!dateString) return "Not set";
        return new Date(dateString).toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const filteredJobs = jobs.filter(job => {
        const matchesSearch =
            job.job_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (job.job_number && job.job_number.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchesStatus = jobStatusFilter === "all" || job.status === jobStatusFilter;
        return matchesSearch && matchesStatus;
    });

    const sortedProcesses = jobProcesses
        .sort((a, b) => (a.process?.sequence_number || 0) - (b.process?.sequence_number || 0));
    const filteredProcesses = sortedProcesses.filter((process) => {
        const assignmentStatus = process.assignments?.[0]?.status || process.status || "pending";
        const matchesStatus = processStatusFilter === "all" || assignmentStatus === processStatusFilter;
        const displayName = getJobProcessDisplayName(process.process?.name ?? "", { isRevision: process.is_revision, revisionNumber: process.revision_number });
        const assigneeName = process.assignments?.[0]?.contributor?.full_name || process.assignments?.[0]?.contributor?.email || "";
        const matchesSearch =
            !processSearchQuery.trim() ||
            displayName.toLowerCase().includes(processSearchQuery.toLowerCase()) ||
            assigneeName.toLowerCase().includes(processSearchQuery.toLowerCase());
        return matchesStatus && matchesSearch;
    });

    const selectedAssignment = selectedProcess?.assignments?.[0] || null;

    return (
        <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-4rem)] overflow-hidden -mt-4 -mx-4 sm:-mt-6 sm:-mx-6">
            {/* First Sidebar - Jobs (fixed; only list scrolls) */}
            <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r bg-card flex flex-col shrink-0 min-h-0">
                <div className="p-3 border-b space-y-3 shrink-0">
                    <div>
                        <h2 className="font-semibold text-sm">Jobs</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">Select a job to view its processes</p>
                    </div>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search jobs..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-9"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                        <Select value={jobStatusFilter} onValueChange={setJobStatusFilter}>
                            <SelectTrigger className="h-9 w-full">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="in_progress">In progress</SelectItem>
                                <SelectItem value="on_hold">On hold</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {(searchQuery || jobStatusFilter !== "all") && (
                        <Button variant="ghost" size="sm" className="w-full h-8 text-xs" onClick={() => {
                            setSearchQuery("");
                            setJobStatusFilter("all");
                        }}>
                            Clear Filters
                        </Button>
                    )}
                </div>

                <ScrollArea className="flex-1 min-h-0 overflow-auto">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredJobs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                            <Briefcase className="h-10 w-10 text-muted-foreground/30 mb-3" />
                            <p className="text-sm text-muted-foreground">No jobs found</p>
                        </div>
                    ) : (
                        <div className="p-2">
                            {filteredJobs.map((job) => {
                                const isSelected = selectedJob?.id === job.id;
                                return (
                                    <div
                                        key={job.id}
                                        onClick={() => setSelectedJob(job)}
                                        className={cn(
                                            "p-3 rounded-lg cursor-pointer transition-all mb-1 border",
                                            isSelected 
                                                ? "bg-primary/10 border-primary" 
                                                : "hover:bg-muted/50 border-transparent"
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <Building2 className="h-5 w-5 text-primary flex-shrink-0" />
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-sm truncate">
                                                    {job.job_name}
                                                </p>
                                                {job.job_number && (
                                                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                        {job.job_number}
                                                    </p>
                                                )}
                                            </div>
                                            <Badge variant="outline" className={cn("text-xs", getStatusColor(job.status))}>
                                                {job.status.replace('_', ' ')}
                                            </Badge>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </ScrollArea>
            </div>

            {/* Second Sidebar - Processes (fixed; only list scrolls) */}
            {selectedJob && (
                <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r bg-card flex flex-col shrink-0 min-h-0">
                    <div className="p-3 border-b space-y-3 shrink-0">
                        <div>
                            <h2 className="font-semibold text-sm">Processes</h2>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">{selectedJob.job_name}</p>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search process or assignee..."
                                value={processSearchQuery}
                                onChange={(e) => setProcessSearchQuery(e.target.value)}
                                className="pl-9 h-9"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                            <Select value={processStatusFilter} onValueChange={setProcessStatusFilter}>
                                <SelectTrigger className="h-9 w-full">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All statuses</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="in_progress">In progress</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        {(processSearchQuery || processStatusFilter !== "all") && (
                            <Button variant="ghost" size="sm" className="w-full h-8 text-xs" onClick={() => {
                                setProcessSearchQuery("");
                                setProcessStatusFilter("all");
                            }}>
                                Clear Filters
                            </Button>
                        )}
                    </div>

                    <ScrollArea className="flex-1 min-h-0 overflow-auto">
                        {loadingProcesses ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : jobProcesses.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                                <FileText className="h-10 w-10 text-muted-foreground/30 mb-3" />
                                <p className="text-sm text-muted-foreground">No processes found</p>
                            </div>
                        ) : filteredProcesses.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                                <Filter className="h-10 w-10 text-muted-foreground/30 mb-3" />
                                <p className="text-sm text-muted-foreground">No processes match filters</p>
                            </div>
                        ) : (
                            <div className="p-2">
                                {filteredProcesses.map((process) => {
                                        const assignment = process.assignments?.[0];
                                        const isSelected = selectedProcess?.id === process.id;
                                        
                                        return (
                                            <div
                                                key={process.id}
                                                onClick={() => setSelectedProcess(process)}
                                                className={cn(
                                                    "p-3 rounded-lg cursor-pointer transition-all mb-1 border",
                                                    isSelected 
                                                        ? "bg-muted border-border" 
                                                        : "hover:bg-muted/50 border-transparent"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div>
                                                        {getStatusIcon(assignment?.status || process.status || 'pending')}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-medium text-sm truncate">
                                                            {getJobProcessDisplayName(process.process?.name ?? 'Process', { isRevision: process.is_revision, revisionNumber: process.revision_number })}
                                                        </p>
                                                        {assignment?.contributor && (
                                                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                                {assignment.contributor.full_name || assignment.contributor.email}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                </div>
                                            </div>
                                        );
                                    })}
                            </div>
                        )}
                    </ScrollArea>
                </div>
            )}

            {/* Main Panel - Process Details (fixed; only this panel scrolls) */}
            <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">
                {selectedProcess ? (
                    <>
                        {/* Process Header - fixed at top of panel */}
                        <div className="p-6 border-b shrink-0">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h1 className="text-2xl font-bold">{getJobProcessDisplayName(selectedProcess.process?.name ?? 'Process', { isRevision: selectedProcess.is_revision, revisionNumber: selectedProcess.revision_number })}</h1>
                                        <Badge variant={selectedAssignment?.status === 'completed' ? 'default' : 'outline'}>
                                            {selectedAssignment?.status?.replace('_', ' ') || selectedProcess.status?.replace('_', ' ') || 'pending'}
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <Briefcase className="h-4 w-4" />
                                            {selectedJob?.job_name}
                                        </span>
                                        {selectedJob?.job_number && (
                                            <span className="text-xs bg-muted px-2 py-0.5 rounded">
                                                {selectedJob.job_number}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Process Content - scrollable area only */}
                        <ScrollArea className="flex-1 min-h-0 overflow-auto">
                            <div className="p-6 space-y-6">
                                {/* Assignment Info */}
                                {selectedAssignment && (
                                    <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                                        <h3 className="font-semibold text-sm mb-3">Assignment Details</h3>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <span className="text-xs text-muted-foreground">Assigned To:</span>
                                                <p className="font-medium flex items-center gap-2 mt-1">
                                                    <User className="h-4 w-4" />
                                                    {selectedAssignment.contributor?.full_name || selectedAssignment.contributor?.email || 'N/A'}
                                                </p>
                                            </div>
                                            <div>
                                                <span className="text-xs text-muted-foreground">Priority:</span>
                                                <p className="font-medium mt-1">
                                                    <Badge variant="outline" className="capitalize">
                                                        {selectedAssignment.priority || 'medium'}
                                                    </Badge>
                                                </p>
                                            </div>
                                            <div>
                                                <span className="text-xs text-muted-foreground">Start Date:</span>
                                                <p className="font-medium flex items-center gap-2 mt-1">
                                                    <Calendar className="h-4 w-4" />
                                                    {formatDate(selectedAssignment.start_date)}
                                                </p>
                                            </div>
                                            <div>
                                                <span className="text-xs text-muted-foreground">End Date:</span>
                                                <p className="font-medium flex items-center gap-2 mt-1">
                                                    <Calendar className="h-4 w-4" />
                                                    {formatDate(selectedAssignment.end_date)}
                                                </p>
                                            </div>
                                        </div>
                                        {selectedAssignment.description && (
                                            <div className="pt-3 border-t">
                                                <span className="text-xs text-muted-foreground">Description:</span>
                                                <p className="text-sm mt-1">{selectedAssignment.description}</p>
                                            </div>
                                        )}

                                        {/* Completed Process Attachments & Notes */}
                                        {selectedAssignment.status === 'completed' && (
                                            (selectedAssignment.completion_notes || 
                                             (selectedAssignment.completion_attachments && 
                                              Array.isArray(selectedAssignment.completion_attachments) && 
                                              selectedAssignment.completion_attachments.length > 0)) && (
                                                <div className="pt-3 border-t">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                                                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Completion Details</span>
                                                    </div>
                                                    
                                                    {/* Completion Notes */}
                                                    {selectedAssignment.completion_notes && (
                                                        <div className="mb-3">
                                                            <span className="text-xs text-muted-foreground">Completion Notes:</span>
                                                            <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-lg p-3 mt-1">
                                                                <p className="text-sm">{selectedAssignment.completion_notes}</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                    
                                                    {/* Completion Attachments */}
                                                    {selectedAssignment.completion_attachments && 
                                                     Array.isArray(selectedAssignment.completion_attachments) && 
                                                     selectedAssignment.completion_attachments.length > 0 && (
                                                        <div>
                                                            <span className="text-xs text-muted-foreground">Completion Attachments:</span>
                                                            <div className="flex flex-wrap gap-2 mt-2">
                                                                {selectedAssignment.completion_attachments.map((path: string, index: number) => {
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
                                            )
                                        )}
                                    </div>
                                )}

                                {/* Process Description */}
                                {selectedProcess.process?.description && (
                                    <div className="bg-muted/30 rounded-lg p-4">
                                        <h3 className="font-semibold text-sm mb-2">Process Description</h3>
                                        <p className="text-sm text-muted-foreground">{selectedProcess.process.description}</p>
                                    </div>
                                )}

                                <Separator />

                                {/* Toggle between Comments and Time Logs */}
                                <div>
                                    <div className="flex items-center gap-1 mb-4 border-b">
                                        <button
                                            onClick={() => setViewMode('details')}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-[1px]",
                                                viewMode === 'details'
                                                    ? "border-primary text-primary"
                                                    : "border-transparent text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            <MessageSquare className="h-4 w-4" /> Comments
                                            <Badge variant="secondary" className="ml-1">{comments.length}</Badge>
                                        </button>
                                        <button
                                            onClick={() => setViewMode('time-logs')}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-[1px]",
                                                viewMode === 'time-logs'
                                                    ? "border-primary text-primary"
                                                    : "border-transparent text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            <History className="h-4 w-4" /> Time Logs
                                            <Badge variant="secondary" className="ml-1">{timeEntries.length}</Badge>
                                        </button>
                                    </div>

                                    {viewMode === 'details' && (
                                        <div className="space-y-6">
                                            {/* Comments List */}
                                            <div className="space-y-4">
                                                {loadingComments ? (
                                                    <div className="flex items-center justify-center py-8">
                                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                    </div>
                                                ) : comments.length === 0 ? (
                                                    <div className="text-center py-8 text-muted-foreground">
                                                        <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                                        <p className="text-sm">No comments yet</p>
                                                        <p className="text-xs mt-1">Be the first to leave a comment</p>
                                                    </div>
                                                ) : (
                                                    comments.map((comment) => {
                                                        const commentDate = new Date(comment.created_at);
                                                        const formattedDate = commentDate.toLocaleDateString('en-US', { 
                                                            month: 'short', 
                                                            day: 'numeric',
                                                            year: commentDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
                                                        });
                                                        const formattedTime = commentDate.toLocaleTimeString('en-US', { 
                                                            hour: 'numeric', 
                                                            minute: '2-digit',
                                                            hour12: true
                                                        });
                                                        const initials = (comment.user_name || 'U')
                                                            .split(' ')
                                                            .map(n => n[0])
                                                            .join('')
                                                            .toUpperCase()
                                                            .slice(0, 2);

                                                        return (
                                                            <div key={comment.id} className="flex gap-3 group">
                                                                <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                                                                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                                                                        {initials}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2 mb-1">
                                                                        <span className="font-semibold text-sm text-foreground">
                                                                            {comment.user_name || 'Anonymous'}
                                                                        </span>
                                                                        <span className="text-xs text-muted-foreground">
                                                                            {formattedDate} at {formattedTime.toLowerCase()}
                                                                        </span>
                                                                    </div>
                                                                    <div className="bg-muted/50 rounded-lg px-4 py-2.5 border border-border/50">
                                                                        <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                                                                            {comment.comment_text || comment.content}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })
                                                )}
                                            </div>

                                            {/* Comment Input */}
                                            <div className="space-y-3 pt-4 border-t">
                                                <div className="flex gap-3">
                                                    <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                                                        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                                                            {(user?.full_name || user?.email || 'U')
                                                                .split(' ')
                                                                .map((n: string) => n[0])
                                                                .join('')
                                                                .toUpperCase()
                                                                .slice(0, 2)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="flex-1 space-y-2">
                                                        <Textarea
                                                            placeholder="Comment on this process..."
                                                            value={newComment}
                                                            onChange={(e) => setNewComment(e.target.value)}
                                                            rows={3}
                                                            className="resize-none"
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                                                    handleSendComment();
                                                                }
                                                            }}
                                                        />
                                                        <div className="flex items-center justify-between">
                                                            <p className="text-xs text-muted-foreground">
                                                                Press Ctrl+Enter to send
                                                            </p>
                                                            <Button 
                                                                onClick={handleSendComment}
                                                                disabled={!newComment.trim() || sendingComment}
                                                                size="sm"
                                                                className="gap-2"
                                                            >
                                                                {sendingComment ? (
                                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                                ) : (
                                                                    <MessageSquare className="h-4 w-4" />
                                                                )}
                                                                Send Comment
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {viewMode === 'time-logs' && (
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
                                                <>
                                                    {/* Total Cost Summary */}
                                                    {(() => {
                                                        const totalCost = timeEntries.reduce((sum, entry) => {
                                                            // Calculate duration from start/end times if duration_minutes is not available
                                                            let durationMinutes = entry.duration_minutes || 0;
                                                            if (!durationMinutes && entry.start_time && entry.end_time) {
                                                                const start = new Date(entry.start_time);
                                                                const end = new Date(entry.end_time);
                                                                durationMinutes = Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
                                                            }
                                                            const hourlyRate = entry.employee?.hourly_rate || 0;
                                                            if (hourlyRate && durationMinutes) {
                                                                return sum + ((durationMinutes / 60) * hourlyRate);
                                                            }
                                                            return sum;
                                                        }, 0);
                                                        const totalHours = timeEntries.reduce((sum, entry) => {
                                                            // Calculate duration from start/end times if duration_minutes is not available
                                                            let durationMinutes = entry.duration_minutes || 0;
                                                            if (!durationMinutes && entry.start_time && entry.end_time) {
                                                                const start = new Date(entry.start_time);
                                                                const end = new Date(entry.end_time);
                                                                durationMinutes = Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
                                                            }
                                                            return sum + (durationMinutes / 60);
                                                        }, 0);

                                                        return totalCost > 0 ? (
                                                            <Card className="p-4 bg-primary/5 border-primary/20">
                                                                <div className="flex items-center justify-between">
                                                                    <div>
                                                                        <p className="text-sm font-medium text-muted-foreground">Total Time & Cost</p>
                                                                        <p className="text-xs text-muted-foreground mt-1">
                                                                            {totalHours.toFixed(2)} hours worked
                                                                        </p>
                                                                    </div>
                                                                    <div className="text-right">
                                                                        <p className="text-2xl font-bold text-primary">
                                                                            ₹{totalCost.toFixed(2)}
                                                                        </p>
                                                                        <p className="text-xs text-muted-foreground mt-1">Total Amount</p>
                                                                    </div>
                                                                </div>
                                                            </Card>
                                                        ) : null;
                                                    })()}
                                                    <div className="space-y-3">
                                                    {timeEntries.map((entry) => {
                                                        // Calculate duration from start/end times if duration_minutes is not available
                                                        let durationMinutes = entry.duration_minutes || 0;
                                                        if (!durationMinutes && entry.start_time && entry.end_time) {
                                                            const start = new Date(entry.start_time);
                                                            const end = new Date(entry.end_time);
                                                            durationMinutes = Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
                                                        }
                                                        const hours = Math.floor(durationMinutes / 60);
                                                        const minutes = durationMinutes % 60;
                                                        const hourlyRate = entry.employee?.hourly_rate || 0;
                                                        const cost = hourlyRate && durationMinutes ? (durationMinutes / 60) * hourlyRate : 0;
                                                        const employeeName = entry.employee?.full_name || 'Unknown';

                                                        return (
                                                            <Card key={entry.id} className="p-4">
                                                                <div className="flex items-start justify-between">
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center gap-2 mb-2">
                                                                            <Clock className="h-4 w-4 text-muted-foreground" />
                                                                            <span className="font-medium text-sm">
                                                                                {formatDateTime(entry.start_time)} - {entry.end_time ? formatDateTime(entry.end_time) : 'Ongoing'}
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 mb-2 text-sm text-muted-foreground">
                                                                            <User className="h-3 w-3" />
                                                                            <span>{employeeName}</span>
                                                                            {hourlyRate > 0 && (
                                                                                <span className="text-xs">• ₹{hourlyRate.toFixed(2)}/hr</span>
                                                                            )}
                                                                        </div>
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
                                                                                            className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                                                                                        >
                                                                                            <Paperclip className="h-3 w-3" />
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
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </ScrollArea>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                            <h3 className="text-lg font-semibold mb-2">Select a Process</h3>
                            <p className="text-sm text-muted-foreground">
                                {selectedJob ? "Choose a process from the list to view details" : "Select a job to view its processes"}
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
