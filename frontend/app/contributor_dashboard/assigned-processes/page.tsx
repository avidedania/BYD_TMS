"use client";

import { useState, useEffect, useCallback, MouseEvent, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Search,
    Filter,
    Clock,
    Calendar,
    Building2,
    Briefcase,
    Play,
    Square,
    Send,
    Loader2,
    CheckCircle2,
    Circle,
    AlertTriangle,
    FileText,
    MessageSquare,
    Paperclip,
    ChevronRight,
    Timer,
    MoreVertical,
    History,
    CheckCheck,
    Layers,
    Pause,
    UserRound
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { StopTimerDialog } from "@/components/processes/StopTimerDialog";
import { SubmitProcessDialog } from "@/components/processes/SubmitProcessDialog";
import { useJobProcessesRealtime, useCommentsRealtime, useTimeEntriesRealtime } from "@/hooks/use-realtime-subscription";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { ProcessAttachmentsTrigger } from "@/components/processes/ProcessAttachmentsTrigger";
import { getProcessStatusBadgeVariant, getStatusBorderColor, formatStatusLabel } from "@/lib/status-utils";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
// ActiveProcessTabs is now handled at the layout level

interface Assignment {
    id: string;
    contributor_id: string;
    status: string;
    progress: number;
    priority?: string;
    description?: string;
    start_date?: string;
    end_date?: string;
    created_at?: string;
    updated_at?: string;
    assigned_by_name?: string;
    assigned_by_role?: 'admin' | 'contributor';
}

interface ProcessItem {
    id: string;
    job_id: string;
    /** Present when loaded with include_attachment_summary=true */
    has_attachments?: boolean;
    attachment_count?: number;
    status: string;
    due_date?: string;
    start_date?: string;
    description?: string;
    is_revision?: boolean;
    revision_number?: number | null;
    process?: {
        id: string;
        name: string;
        sequence_number: number;
        description?: string;
    };
    job?: {
        id: string;
        job_name: string;
        job_number: string;
        client?: {
            company_name: string;
        };
    };
    assignments?: Assignment[];
}

interface Comment {
    id: string;
    content?: string;
    comment_text?: string;
    created_at: string;
    user_id: string;
    user_name?: string;
}

export default function AssignedProcessesPage() {
    const { user } = useAuth();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const processIdParam = searchParams.get('processId');
    const selectedId = processIdParam || searchParams.get('selected');
    const statusParam = searchParams.get('status');
    const overdueParam = searchParams.get('overdue');
    
    const [processes, setProcesses] = useState<ProcessItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProcess, setSelectedProcess] = useState<ProcessItem | null>(null);
    
    // Filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [jobFilter, setJobFilter] = useState("all");
    const [clientFilter, setClientFilter] = useState("all");
    const [overdueFilter, setOverdueFilter] = useState(false);
    
    // Comments
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState("");
    const [loadingComments, setLoadingComments] = useState(false);
    const [sendingComment, setSendingComment] = useState(false);
    
    // Timer - Support for multiple active timers
    const [activeTimers, setActiveTimers] = useState<any[]>([]);
    const [timerLoading, setTimerLoading] = useState(false);
    
    // Legacy single timer support (for currently selected process)
    const activeTimer = activeTimers.find(t => 
        t.job_process_assignment?.job_process?.id === selectedProcess?.id
    )?.id || null;
    const [elapsedTime, setElapsedTime] = useState(0);
    
    // Dialogs
    const [stopTimerDialogOpen, setStopTimerDialogOpen] = useState(false);
    const [submitProcessDialogOpen, setSubmitProcessDialogOpen] = useState(false);
    const [revisionConfirmOpen, setRevisionConfirmOpen] = useState(false);
    const [creatingRevision, setCreatingRevision] = useState(false);
    
    // View mode: 'details' or 'time-logs'
    const [viewMode, setViewMode] = useState<'details' | 'time-logs'>('details');
    
    // Time entries for time logs view
    const [timeEntries, setTimeEntries] = useState<any[]>([]);
    const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);

    // Apply filters from URL params on mount
    useEffect(() => {
        if (statusParam) {
            setStatusFilter(statusParam);
        }
        if (overdueParam === 'true') {
            setOverdueFilter(true);
            // If overdue filter is active, we might want to clear status filter or keep it
            // For now, we'll keep both filters active
        }
    }, [statusParam, overdueParam]);

    const buildProcessUrl = useCallback((processId?: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("selected");
        if (processId) {
            params.set("processId", processId);
        } else {
            params.delete("processId");
        }
        const queryString = params.toString();
        return queryString ? `${pathname}?${queryString}` : pathname;
    }, [pathname, searchParams]);

    const handleProcessLinkClick = useCallback(
        (event: MouseEvent<HTMLAnchorElement>, process: ProcessItem) => {
            if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                event.button !== 0
            ) {
                return;
            }
            setSelectedProcess(process);
        },
        []
    );

    // Fetch processes and check for active timer
    useEffect(() => {
        if (user?.id) {
            fetchProcesses();
            checkActiveTimer();
        }
    }, [user?.id]);

    // Check for active timers on page load (supports multiple)
    const checkActiveTimer = async () => {
        try {
            const res = await fetch(`/api/time-entries?employee_id=${user?.id}&active_only=true`);
            const data = await res.json();
            if (data.success && data.data?.length > 0) {
                // Filter to only entries without end_time (active)
                const activeEntries = data.data.filter((entry: any) => !entry.end_time);
                setActiveTimers(activeEntries);
                
                // If we have a selected process, find and update elapsed time for its timer
                if (selectedProcess) {
                    const matchingTimer = activeEntries.find((entry: any) => 
                        entry.job_process_assignment?.job_process?.id === selectedProcess.id
                    );
                    if (matchingTimer) {
                        const elapsed = Math.floor((Date.now() - new Date(matchingTimer.start_time).getTime()) / 1000);
                        setElapsedTime(elapsed);
                    }
                }
            } else {
                setActiveTimers([]);
            }
        } catch (error) {
            console.error('Error checking active timer:', error);
        }
    };

    // Auto-select process from URL param
    useEffect(() => {
        if (!selectedId) {
            setSelectedProcess(null);
            return;
        }

        if (processes.length === 0) return;

        const process = processes.find(p => p.id === selectedId);
        setSelectedProcess(process || null);
    }, [selectedId, processes]);

    // Timer tick for selected process
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (activeTimer) {
            const timer = activeTimers.find(t => t.id === activeTimer);
            if (timer) {
                interval = setInterval(() => {
                    const accumulatedSeconds = (timer.accumulated_duration_minutes || 0) * 60;
                    
                    // If paused, use accumulated time only
                    if (timer.paused_at) {
                        setElapsedTime(accumulatedSeconds);
                    } else {
                        // If running, add current session time to accumulated
                        const start = new Date(timer.start_time).getTime();
                        const currentSessionSeconds = Math.floor((Date.now() - start) / 1000);
                        setElapsedTime(accumulatedSeconds + currentSessionSeconds);
                    }
                }, 1000);
            }
        } else {
            setElapsedTime(0);
        }
        return () => clearInterval(interval);
    }, [activeTimer, activeTimers, selectedProcess?.id]);

    // Listen for timer events
    useEffect(() => {
        const handleTimerStopped = () => {
            checkActiveTimer(); // Refresh all active timers
        };
        const handleTimerPaused = () => {
            checkActiveTimer(); // Refresh all active timers
        };
        const handleTimerResumed = () => {
            checkActiveTimer(); // Refresh all active timers
        };
        
        window.addEventListener('timer-stopped', handleTimerStopped);
        window.addEventListener('timer-paused', handleTimerPaused);
        window.addEventListener('timer-resumed', handleTimerResumed);
        
        return () => {
            window.removeEventListener('timer-stopped', handleTimerStopped);
            window.removeEventListener('timer-paused', handleTimerPaused);
            window.removeEventListener('timer-resumed', handleTimerResumed);
        };
    }, []);

    const fetchProcesses = async () => {
        setLoading(true);
        try {
            const res = await fetch(
                `/api/job-processes?contributor_id=${user?.id}&include_attachment_summary=true`
            );
            const data = await res.json();
            
            if (data.success) {
                const nextProcesses = data.data || [];
                setProcesses(nextProcesses);
                // Don't auto-select any process - wait for user to click
                return nextProcesses as ProcessItem[];
            }
            return [] as ProcessItem[];
        } catch (error) {
            console.error('Error fetching processes:', error);
            toast.error("Failed to load processes");
            return [] as ProcessItem[];
        } finally {
            setLoading(false);
        }
    };

    const fetchComments = async (processId: string) => {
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
    };

    const fetchTimeEntries = async (processId: string) => {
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
    };

    // Fetch comments when process selected
    useEffect(() => {
        if (selectedProcess?.id) {
            fetchComments(selectedProcess.id);
            // Reset view mode when selecting a new process
            setViewMode('details');
        }
    }, [selectedProcess?.id]);

    // Fetch time entries when switching to time-logs view
    useEffect(() => {
        if (viewMode === 'time-logs' && selectedProcess?.id) {
            fetchTimeEntries(selectedProcess.id);
        }
    }, [viewMode, selectedProcess?.id]);

    // Real-time subscriptions for automatic updates
    const handleRealtimeUpdate = useCallback(() => {
        console.log('Realtime update received - refreshing processes');
        fetchProcesses();
    }, [user?.id]);

    const handleCommentsUpdate = useCallback(() => {
        if (selectedProcess?.id) {
            console.log('Realtime comment update - refreshing comments');
            fetchComments(selectedProcess.id);
        }
    }, [selectedProcess?.id]);

    const handleTimeEntriesUpdate = useCallback(() => {
        if (selectedProcess?.id && viewMode === 'time-logs') {
            console.log('Realtime time entries update - refreshing');
            fetchTimeEntries(selectedProcess.id);
        }
        checkActiveTimer();
    }, [selectedProcess?.id, viewMode]);

    // Subscribe to real-time updates
    useJobProcessesRealtime(handleRealtimeUpdate, !!user?.id);
    useCommentsRealtime(handleCommentsUpdate, selectedProcess?.id, !!selectedProcess?.id);
    useTimeEntriesRealtime(handleTimeEntriesUpdate, !!user?.id);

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

    const handleStartTimer = async () => {
        if (!selectedProcess) return;
        
        // Check if this process already has an active timer
        const existingTimer = activeTimers.find(t => 
            t.job_process_assignment?.job_process?.id === selectedProcess.id
        );
        if (existingTimer) {
            toast.info("Timer is already running for this process");
            return;
        }
        
        setTimerLoading(true);
        try {
            // Get the assignment ID for this user
            const myAssignment = selectedProcess.assignments?.find(
                a => a.contributor_id === user?.id
            );
            
            if (!myAssignment) {
                toast.error("Assignment not found");
                return;
            }
            
            const res = await fetch('/api/time-entries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    job_process_assignment_id: myAssignment.id,
                    employee_id: user?.id,
                    start_time: new Date().toISOString()
                })
            });
            
            const data = await res.json();
            if (data.success) {
                // Add to active timers list
                setActiveTimers(prev => [...prev, data.data]);
                setElapsedTime(0);
                toast.success("Timer started");
                // Notify header to refresh timer
                window.dispatchEvent(new CustomEvent('timer-started'));
                
                // Update assignment status to 'in_progress' if currently pending
                if (myAssignment.status === 'pending' || !myAssignment.status) {
                    try {
                        await fetch(`/api/job-process-assignments/${myAssignment.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'in_progress' })
                        });
                        
                        // Update local state
                        setSelectedProcess(prev => {
                            if (!prev) return prev;
                            return {
                                ...prev,
                                assignments: prev.assignments?.map(a => 
                                    a.id === myAssignment.id 
                                        ? { ...a, status: 'in_progress' }
                                        : a
                                )
                            };
                        });
                        
                        // Refresh processes list
                        fetchProcesses();
                    } catch (err) {
                        console.error('Error updating assignment status:', err);
                    }
                }
            } else {
                toast.error(data.error || "Failed to start timer");
            }
        } catch (error) {
            toast.error("Failed to start timer");
        } finally {
            setTimerLoading(false);
        }
    };

    const handleStopTimer = () => {
        if (!activeTimer) return;
        // Open the stop timer dialog instead of directly stopping
        setStopTimerDialogOpen(true);
    };

    const handlePauseTimer = async () => {
        if (!activeTimer) return;
        
        setTimerLoading(true);
        try {
            const response = await fetch(`/api/time-entries/${activeTimer}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'pause' }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Timer paused");
                checkActiveTimer(); // Refresh timers
                window.dispatchEvent(new CustomEvent('timer-paused'));
            } else {
                throw new Error(data.error || "Failed to pause timer");
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to pause timer");
        } finally {
            setTimerLoading(false);
        }
    };

    const handleResumeTimer = async () => {
        if (!activeTimer) return;
        
        setTimerLoading(true);
        try {
            const response = await fetch(`/api/time-entries/${activeTimer}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'resume' }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Timer resumed");
                checkActiveTimer(); // Refresh timers
                window.dispatchEvent(new CustomEvent('timer-resumed'));
            } else {
                throw new Error(data.error || "Failed to resume timer");
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to resume timer");
        } finally {
            setTimerLoading(false);
        }
    };

    const handleTimerStopped = (stoppedTimerId?: string) => {
        // Remove the stopped timer from active timers
        if (stoppedTimerId) {
            setActiveTimers(prev => prev.filter(t => t.id !== stoppedTimerId));
        }
        setElapsedTime(0);
        // Notify layout to refresh timers
        window.dispatchEvent(new CustomEvent('timer-stopped'));
        fetchProcesses(); // Refresh to get updated data
    };
    
    const handleProcessSubmitted = () => {
        fetchProcesses(); // Refresh the list
        // Update selected process status locally
        if (selectedProcess && selectedAssignment) {
            const updated = {
                ...selectedProcess,
                assignments: selectedProcess.assignments?.map(a => 
                    a.id === selectedAssignment.id 
                        ? { ...a, status: 'completed', progress: 100 }
                        : a
                )
            };
            setSelectedProcess(updated);
        }
    };

    const handleCreateRevision = async () => {
        if (!selectedProcess || !selectedAssignment || !user?.id) return;

        setCreatingRevision(true);
        try {
            const revisionRes = await fetch('/api/job-processes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_revision: true,
                    revision_of_job_process_id: selectedProcess.id,
                    assignment: {
                        contributor_id: selectedAssignment.contributor_id || user.id,
                        description: selectedAssignment.description || selectedProcess.description || null,
                        priority: selectedAssignment.priority || 'medium',
                        start_date: selectedAssignment.start_date || selectedProcess.start_date || null,
                        end_date: selectedAssignment.end_date || selectedProcess.due_date || null,
                    },
                }),
            });
            const revisionData = await revisionRes.json();
            if (!revisionData.success || !revisionData.data?.id) {
                throw new Error(revisionData.error || 'Failed to create revision');
            }

            const newRevisionId = revisionData.data.id as string;

            const refreshed = await fetchProcesses();
            const createdRevision = refreshed.find((p) => p.id === newRevisionId) || null;
            if (createdRevision) {
                setSelectedProcess(createdRevision);
            }

            const revisionNo = revisionData.data.revision_number;
            toast.success(
                revisionNo
                    ? `Revision ${revisionNo} created successfully`
                    : 'Revision created successfully'
            );
        } catch (error: any) {
            toast.error(error?.message || 'Failed to create revision');
        } finally {
            setCreatingRevision(false);
            setRevisionConfirmOpen(false);
        }
    };

    const formatElapsedTime = (seconds: number) => {
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const getMyAssignment = (process: ProcessItem) => {
        return process.assignments?.find(
            a => a.contributor_id === user?.id
        );
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <CheckCircle2 className="h-4 w-4 text-green-500" />;
            case 'in_progress':
                return <Circle className="h-4 w-4 text-blue-500 fill-blue-200" />;
            case 'blocked':
                return <AlertTriangle className="h-4 w-4 text-red-500" />;
            default:
                return <Circle className="h-4 w-4 text-gray-400" />;
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'bg-red-100 text-red-700 border-red-200';
            case 'low': return 'bg-gray-100 text-gray-700 border-gray-200';
            default: return 'bg-yellow-100 text-yellow-700 border-yellow-200';
        }
    };

    // Get unique jobs for filter dropdown
    const uniqueJobs = Array.from(
        new Map(
            processes
                .filter(p => p.job?.id)
                .map(p => [p.job!.id, {
                    id: p.job!.id,
                    name: p.job!.job_name || 'Unnamed Job',
                    number: p.job!.job_number || '',
                    display: `${p.job!.job_name || 'Unnamed Job'}${p.job!.job_number ? ` (${p.job!.job_number})` : ''}`
                }])
        ).values()
    ).sort((a, b) => a.display.localeCompare(b.display));

    // Derive unique client list
    const uniqueClients = useMemo(() => {
        const names = processes
            .map(p => p.job?.client?.company_name)
            .filter(Boolean) as string[];
        return Array.from(new Set(names)).sort();
    }, [processes]);

    // Filter processes
    const filteredProcesses = processes.filter(process => {
        const myAssignment = getMyAssignment(process);
        const status = myAssignment?.status || 'pending';
        const priority = myAssignment?.priority || 'medium';

        const matchesSearch =
            (getJobProcessDisplayName(process.process?.name ?? '', { isRevision: process.is_revision, revisionNumber: process.revision_number })).toLowerCase().includes(searchQuery.toLowerCase()) ||
            (process.job?.job_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (process.job?.job_number || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (process.job?.client?.company_name || '').toLowerCase().includes(searchQuery.toLowerCase());

        const matchesStatus = statusFilter === 'all' || status === statusFilter;
        const matchesPriority = priorityFilter === 'all' || priority === priorityFilter;
        const matchesJob = jobFilter === 'all' || process.job?.id === jobFilter;
        const matchesClient = clientFilter === 'all' || process.job?.client?.company_name === clientFilter;

        // Overdue filter: check if due date has passed and process is not completed
        const matchesOverdue = !overdueFilter || (
            process.due_date &&
            new Date(process.due_date) < new Date() &&
            status !== 'completed' &&
            (myAssignment?.progress || 0) < 100
        );

        return matchesSearch && matchesStatus && matchesPriority && matchesJob && matchesClient && matchesOverdue;
    });

    const assignmentTimestampMs = (iso?: string) => {
        if (!iso) return 0;
        const t = new Date(iso).getTime();
        return Number.isNaN(t) ? 0 : t;
    };

    const displayOrderedProcesses = [...filteredProcesses].sort((a, b) => {
        const aA = getMyAssignment(a);
        const bA = getMyAssignment(b);
        const aDone = (aA?.status || 'pending') === 'completed';
        const bDone = (bA?.status || 'pending') === 'completed';
        if (aDone !== bDone) return aDone ? 1 : -1;
        if (!aDone) {
            const tb = assignmentTimestampMs(bA?.created_at);
            const ta = assignmentTimestampMs(aA?.created_at);
            if (tb !== ta) return tb - ta;
            return b.id.localeCompare(a.id);
        }
        const tb = assignmentTimestampMs(bA?.updated_at || bA?.created_at);
        const ta = assignmentTimestampMs(aA?.updated_at || aA?.created_at);
        if (tb !== ta) return tb - ta;
        return b.id.localeCompare(a.id);
    });

    const selectedAssignment = selectedProcess ? getMyAssignment(selectedProcess) : null;

    return (
        <div className="flex flex-col lg:flex-row -m-4 sm:-m-6 h-auto lg:h-[calc(100vh-2rem)]">
            {/* Process List Sidebar */}
            <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r bg-card flex flex-col">
                {/* Search & Filters Header */}
                <div className="p-4 border-b space-y-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search processes..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-9"
                        />
                    </div>
                    <div className="flex gap-2 flex-wrap">
                        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                            <SelectTrigger className="h-8 text-xs flex-1 min-w-[120px]">
                                <SelectValue placeholder="Priority" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priority</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={statusFilter} onValueChange={(value) => {
                            setStatusFilter(value);
                            // Clear overdue filter when manually changing status filter
                            if (overdueFilter) {
                                setOverdueFilter(false);
                            }
                        }}>
                            <SelectTrigger className="h-8 text-xs flex-1 min-w-[120px]">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={jobFilter} onValueChange={setJobFilter}>
                            <SelectTrigger className="h-8 text-xs flex-1 min-w-[140px]">
                                <SelectValue placeholder="Job" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Jobs</SelectItem>
                                {uniqueJobs.map(job => (
                                    <SelectItem key={job.id} value={job.id}>
                                        {job.display}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={clientFilter} onValueChange={setClientFilter}>
                            <SelectTrigger className="h-8 text-xs flex-1 min-w-[140px]">
                                <SelectValue placeholder="Client" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Clients</SelectItem>
                                {uniqueClients.map(name => (
                                    <SelectItem key={name} value={name}>{name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {(searchQuery || statusFilter !== 'all' || priorityFilter !== 'all' || jobFilter !== 'all' || clientFilter !== 'all' || overdueFilter) && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => {
                                    setSearchQuery("");
                                    setStatusFilter("all");
                                    setPriorityFilter("all");
                                    setJobFilter("all");
                                    setClientFilter("all");
                                    setOverdueFilter(false);
                                }}
                            >
                                Clear
                            </Button>
                        )}
                    </div>
                </div>

                {/* Process List */}
                <ScrollArea className="flex-1">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : displayOrderedProcesses.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                            <FileText className="h-10 w-10 text-muted-foreground/30 mb-3" />
                            <p className="text-sm text-muted-foreground">No processes found</p>
                        </div>
                    ) : (
                        <div className="p-2">
                            {displayOrderedProcesses.map((process) => {
                                const myAssignment = getMyAssignment(process);
                                const isSelected = selectedProcess?.id === process.id;
                                const hasActiveTimer = activeTimers.some(t => 
                                    t.job_process_assignment?.job_process?.id === process.id
                                );
                                
                                return (
                                    <Link
                                        key={process.id}
                                        href={buildProcessUrl(process.id)}
                                        onClick={(event) => handleProcessLinkClick(event, process)}
                                        className={cn(
                                            "block p-3 rounded-lg cursor-pointer transition-all mb-2 border-l-4",
                                            isSelected
                                                ? "bg-muted border-border border-l-primary"
                                                : "hover:bg-muted/50 border-transparent",
                                            hasActiveTimer && "bg-red-50/50 dark:bg-red-900/10 border-l-red-500",
                                            !hasActiveTimer && `border-l-muted-foreground`
                                        )}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="relative mt-0.5">
                                                {hasActiveTimer ? (
                                                    <div className="relative">
                                                        <Clock className="h-4 w-4 text-red-500" />
                                                        <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                                                    </div>
                                                ) : (
                                                    getStatusIcon(myAssignment?.status || 'pending')
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-sm truncate">
                                                    {getJobProcessDisplayName(process.process?.name ?? 'Process', { isRevision: process.is_revision, revisionNumber: process.revision_number })}
                                                </p>
                                                <div className="mt-1 space-y-1">
                                                    {process.job?.client?.company_name ? (
                                                        <p className="text-xs font-medium text-primary truncate">
                                                            {process.job.client.company_name}
                                                        </p>
                                                    ) : null}
                                                    {process.job?.job_number ? (
                                                        <p className="text-xs font-mono text-muted-foreground truncate">
                                                            {process.job.job_number}
                                                        </p>
                                                    ) : null}
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {myAssignment?.priority && (
                                                            <Badge
                                                                variant={myAssignment.priority === 'high' ? 'destructive' : myAssignment.priority === 'medium' ? 'default' : 'secondary'}
                                                                className="text-[10px] px-1.5 py-0"
                                                            >
                                                                {formatStatusLabel(myAssignment.priority)}
                                                            </Badge>
                                                        )}
                                                        <Badge
                                                            variant={getProcessStatusBadgeVariant(myAssignment?.status || 'pending')}
                                                            className="text-[10px] px-1.5 py-0"
                                                        >
                                                            {formatStatusLabel(myAssignment?.status || 'pending')}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            </div>
                                            {hasActiveTimer && (
                                                <Badge variant="destructive" className="text-xs px-1.5 py-0 flex-shrink-0">
                                                    <Clock className="h-3 w-3 mr-0.5" />
                                                    Active
                                                </Badge>
                                            )}
                                            <ProcessAttachmentsTrigger
                                                jobProcessId={process.id}
                                                hasAttachments={Boolean(process.has_attachments)}
                                                attachmentCount={process.attachment_count}
                                            />
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </ScrollArea>

                {/* Process Count */}
                <div className="p-3 border-t text-xs text-muted-foreground text-center">
                    {displayOrderedProcesses.length} process{displayOrderedProcesses.length !== 1 ? 'es' : ''}
                </div>
            </div>

            {/* Process Details Panel */}
            <div className="flex-1 flex flex-col bg-background">
                {selectedProcess ? (
                    <>
                        {/* Process Header */}
                        <div className="p-6 border-b">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h1 className="text-2xl font-bold">{getJobProcessDisplayName(selectedProcess.process?.name ?? 'Process', { isRevision: selectedProcess.is_revision, revisionNumber: selectedProcess.revision_number })}</h1>
                                        <Badge variant={selectedAssignment?.status === 'completed' ? 'default' : 'outline'}>
                                            {selectedAssignment?.status?.replace('_', ' ') || 'pending'}
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <Building2 className="h-4 w-4" />
                                            {selectedProcess.job?.client?.company_name}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Briefcase className="h-4 w-4" />
                                            {selectedProcess.job?.job_name}
                                        </span>
                                        <span className="text-xs bg-muted px-2 py-0.5 rounded">
                                            {selectedProcess.job?.job_number}
                                        </span>
                                    </div>
                                </div>
                                
                                {/* Timer Controls Only */}
                                <div className="flex items-center gap-2">
                                    {selectedAssignment?.status === 'completed' ? (
                                        <div className="flex flex-col items-end gap-2">
                                            <Badge variant="default" className="bg-green-600 gap-1 py-1.5 px-3">
                                                <CheckCircle2 className="h-4 w-4" />
                                                Completed
                                            </Badge>
                                            <Button
                                                variant="default"
                                                size="sm"
                                                onClick={() => setRevisionConfirmOpen(true)}
                                                disabled={creatingRevision}
                                                className="rounded-full px-5 bg-purple-600 hover:bg-purple-700 text-white"
                                            >
                                                {creatingRevision ? (
                                                    <>
                                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                        Creating Revision...
                                                    </>
                                                ) : (
                                                    'Revision'
                                                )}
                                            </Button>
                                        </div>
                                    ) : activeTimer ? (() => {
                                        const timer = activeTimers.find(t => t.id === activeTimer);
                                        const isPaused = timer?.paused_at;
                                        
                                        return (
                                            <div className={cn(
                                                "flex items-center gap-3 px-4 py-2 rounded-lg border",
                                                isPaused 
                                                    ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"
                                                    : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                                            )}>
                                                <div className="text-right">
                                                    <p className={cn(
                                                        "text-xs",
                                                        isPaused 
                                                            ? "text-blue-600 dark:text-blue-400"
                                                            : "text-red-600 dark:text-red-400"
                                                    )}>
                                                        {isPaused ? "Paused" : "Active"}
                                                    </p>
                                                    <p className={cn(
                                                        "text-lg font-mono font-bold",
                                                        isPaused 
                                                            ? "text-blue-700 dark:text-blue-300"
                                                            : "text-red-700 dark:text-red-300"
                                                    )}>
                                                        {formatElapsedTime(elapsedTime)}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {isPaused ? (
                                                        <Button 
                                                            variant="default" 
                                                            size="sm"
                                                            onClick={handleResumeTimer}
                                                            disabled={timerLoading}
                                                            className="bg-green-600 hover:bg-green-700"
                                                        >
                                                            {timerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                                                            Resume
                                                        </Button>
                                                    ) : (
                                                        <Button 
                                                            variant="outline" 
                                                            size="sm"
                                                            onClick={handlePauseTimer}
                                                            disabled={timerLoading}
                                                            className="border-blue-600 text-blue-600 hover:bg-blue-50"
                                                        >
                                                            {timerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pause className="h-4 w-4" />}
                                                            Pause
                                                        </Button>
                                                    )}
                                                    <Button 
                                                        variant="destructive" 
                                                        size="sm"
                                                        onClick={handleStopTimer}
                                                        disabled={timerLoading}
                                                    >
                                                        {timerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />}
                                                        Stop
                                                    </Button>
                                                </div>
                                            </div>
                                        );
                                    })() : (
                                        <Button 
                                            onClick={handleStartTimer}
                                            disabled={timerLoading}
                                            className="gap-2"
                                        >
                                            {timerLoading ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Play className="h-4 w-4" />
                                            )}
                                            Start Timer
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Process Content - Scrollable */}
                        <ScrollArea className="flex-1">
                            <div className="p-6 space-y-6">
                                {/* Job & Client Info - Always Visible */}
                                <div className="bg-muted/30 rounded-lg p-4 space-y-2">
                                    <div className="flex items-center gap-2 text-sm">
                                        <span className="text-muted-foreground font-medium min-w-[80px]">Job Name:</span>
                                        <span className="font-semibold">{selectedProcess.job?.job_name}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                        <span className="text-muted-foreground font-medium min-w-[80px]">Job #:</span>
                                        <span className="font-mono">{selectedProcess.job?.job_number}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                        <span className="text-muted-foreground font-medium min-w-[80px]">Client:</span>
                                        <span>{selectedProcess.job?.client?.company_name}</span>
                                    </div>
                                </div>

                                {/* Status & Priority Section - Always Visible */}
                                <div className="bg-muted/50 rounded-lg p-4">
                                    <div className="flex items-center justify-between">
                                        <Badge className={getPriorityColor(selectedAssignment?.priority || 'medium')}>
                                            {selectedAssignment?.priority || 'medium'} priority
                                        </Badge>
                                        <span className="text-muted-foreground text-sm">
                                            Status: {selectedAssignment?.status?.replace('_', ' ') || 'pending'}
                                        </span>
                                    </div>
                                    
                                    {/* Only show progress bar for completed processes */}
                                    {selectedAssignment?.status === 'completed' && (
                                        <div className="mt-4 pt-4 border-t">
                                            <div className="flex items-center justify-between mb-2">
                                                <h3 className="font-semibold flex items-center gap-2 text-sm">
                                                    <Timer className="h-4 w-4" />
                                                    Progress
                                                </h3>
                                                <span className="text-xl font-bold text-green-600">
                                                    100%
                                                </span>
                                            </div>
                                            <Progress value={100} className="h-3" />
                                        </div>
                                    )}
                                </div>

                                {/* Details Grid - Always Visible */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-4 rounded-lg border">
                                        <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                            <Calendar className="h-4 w-4" />
                                            <span className="text-sm font-medium">Start Date</span>
                                        </div>
                                        <p className="font-semibold">
                                            {selectedAssignment?.start_date 
                                                ? new Date(selectedAssignment.start_date).toLocaleDateString('en-US', { 
                                                    weekday: 'short', month: 'short', day: 'numeric' 
                                                })
                                                : 'Not set'}
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-lg border">
                                        <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                            <Calendar className="h-4 w-4" />
                                            <span className="text-sm font-medium">Due Date</span>
                                        </div>
                                        <p className={cn(
                                            "font-semibold",
                                            (selectedAssignment?.end_date ?? selectedProcess.due_date) && new Date(selectedAssignment?.end_date ?? selectedProcess.due_date!) < new Date()
                                                ? "text-red-600" : ""
                                        )}>
                                            {(selectedAssignment?.end_date ?? selectedProcess.due_date)
                                                ? new Date(selectedAssignment?.end_date ?? selectedProcess.due_date!).toLocaleDateString('en-US', {
                                                    weekday: 'short', month: 'short', day: 'numeric'
                                                })
                                                : 'Not set'}
                                        </p>
                                    </div>
                                </div>

                                {/* Assigned by - who assigned this process */}
                                {(selectedAssignment?.assigned_by_name != null && selectedAssignment.assigned_by_name !== '') && (
                                    <div className="p-4 rounded-lg border">
                                        <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                            <UserRound className="h-4 w-4" />
                                            <span className="text-sm font-medium">Assigned by</span>
                                        </div>
                                        <p className="font-semibold">
                                            {selectedAssignment.assigned_by_name}
                                            {selectedAssignment.assigned_by_role && (
                                                <span className="text-muted-foreground font-normal text-sm ml-1">
                                                    ({selectedAssignment.assigned_by_role === 'admin' ? 'Admin' : 'Contributor'})
                                                </span>
                                            )}
                                        </p>
                                    </div>
                                )}

                                {/* Description - Always Visible */}
                                {(selectedProcess.description || selectedAssignment?.description) && (
                                    <div className="p-4 rounded-lg border">
                                        <div className="flex items-center gap-2 mb-3 text-muted-foreground">
                                            <FileText className="h-4 w-4" />
                                            <span className="text-sm font-medium">Description / Notes</span>
                                        </div>
                                        <p className="text-sm whitespace-pre-wrap">
                                            {selectedAssignment?.description || selectedProcess.description}
                                        </p>
                                    </div>
                                )}

                                <Separator />

                                {/* Action Buttons & Submit Process */}
                                <div className="flex items-center gap-3">
                                    {selectedAssignment?.status !== 'completed' && (
                                        <Button
                                            onClick={() => setSubmitProcessDialogOpen(true)}
                                            className="gap-2 bg-green-600 hover:bg-green-700"
                                        >
                                            <CheckCheck className="h-4 w-4" />
                                            Submit Process
                                        </Button>
                                    )}
                                </div>

                                <Separator />

                                {/* Toggle between Comments and Time Logs */}
                                <div>
                                    {/* Tab Headers */}
                                    <div className="flex items-center gap-1 mb-4 border-b">
                                        <button
                                            onClick={() => setViewMode('details')}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors",
                                                viewMode === 'details' 
                                                    ? "border-primary text-primary" 
                                                    : "border-transparent text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            <MessageSquare className="h-4 w-4" />
                                            Comments
                                            <Badge variant="secondary" className="text-xs ml-1">
                                                {comments.length}
                                            </Badge>
                                        </button>
                                        <button
                                            onClick={() => setViewMode('time-logs')}
                                            className={cn(
                                                "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors",
                                                viewMode === 'time-logs' 
                                                    ? "border-primary text-primary" 
                                                    : "border-transparent text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            <History className="h-4 w-4" />
                                            Time Logs
                                            <Badge variant="secondary" className="text-xs ml-1">
                                                {timeEntries.length}
                                            </Badge>
                                        </button>
                                    </div>

                                    {/* Comments Section */}
                                    {viewMode === 'details' && (
                                        <div className="space-y-6">
                                            {/* Comments List */}
                                            <div className="space-y-4">
                                                {loadingComments ? (
                                                    <div className="flex justify-center py-8">
                                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                    </div>
                                                ) : comments.length === 0 ? (
                                                    <div className="text-center py-8 text-muted-foreground">
                                                        <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-30" />
                                                        <p className="text-sm">No comments yet</p>
                                                        <p className="text-xs">Be the first to leave a comment</p>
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

                                    {/* Time Logs Section */}
                                    {viewMode === 'time-logs' && (
                                        <div className="space-y-4">
                                            {/* Total Time Summary */}
                                            {timeEntries.length > 0 && (() => {
                                                const totalMinutes = timeEntries
                                                    .filter(e => e.end_time)
                                                    .reduce((acc, entry) => {
                                                        const start = new Date(entry.start_time);
                                                        const end = new Date(entry.end_time);
                                                        return acc + Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
                                                    }, 0);
                                                const hours = Math.floor(totalMinutes / 60);
                                                const mins = totalMinutes % 60;
                                                const totalHours = totalMinutes / 60;
                                                
                                                // Get hourly rate from first entry's employee data or fetch user's hourly rate
                                                const hourlyRate = timeEntries[0]?.employee?.hourly_rate || 0;
                                                const totalCost = hourlyRate && totalHours ? totalHours * hourlyRate : 0;

                                                return (
                                                    <div className="bg-primary/5 rounded-lg p-4 border border-primary/20">
                                                        <div className="grid grid-cols-3 gap-4">
                                                            <div>
                                                                <p className="text-sm text-muted-foreground">Total Time Worked</p>
                                                                <p className="text-2xl font-bold text-primary">
                                                                    {hours}h {mins}m
                                                                </p>
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-sm text-muted-foreground">Sessions</p>
                                                                <p className="text-2xl font-bold">{timeEntries.filter(e => e.end_time).length}</p>
                                                            </div>
                                                            {hourlyRate > 0 && (
                                                                <div className="text-right">
                                                                    <p className="text-sm text-muted-foreground">Total Amount</p>
                                                                    <p className="text-2xl font-bold text-primary">
                                                                        ₹{totalCost.toFixed(2)}
                                                                    </p>
                                                                    <p className="text-xs text-muted-foreground mt-1">
                                                                        @ ₹{hourlyRate.toFixed(2)}/hr
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })()}

                                            {/* Time Entries List */}
                                            {loadingTimeEntries ? (
                                                <div className="flex justify-center py-12">
                                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                                </div>
                                            ) : timeEntries.length === 0 ? (
                                                <div className="text-center py-12 text-muted-foreground">
                                                    <Clock className="h-12 w-12 mx-auto mb-3 opacity-30" />
                                                    <p className="font-medium">No time entries yet</p>
                                                    <p className="text-sm">Start the timer to begin tracking your work</p>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {timeEntries.map((entry, index) => {
                                                        const start = new Date(entry.start_time);
                                                        const end = entry.end_time ? new Date(entry.end_time) : null;
                                                        const durationMs = end ? end.getTime() - start.getTime() : Date.now() - start.getTime();
                                                        const durationMins = Math.floor(durationMs / (1000 * 60));
                                                        const hours = Math.floor(durationMins / 60);
                                                        const mins = durationMins % 60;
                                                        const secs = Math.floor((durationMs / 1000) % 60);

                                                        return (
                                                            <div 
                                                                key={entry.id} 
                                                                className={cn(
                                                                    "p-4 rounded-lg border",
                                                                    !end && "border-red-200 bg-red-50 dark:bg-red-900/10"
                                                                )}
                                                            >
                                                                <div className="flex items-start justify-between">
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center gap-2 mb-2">
                                                                            <Badge variant={end ? "secondary" : "destructive"}>
                                                                                {end ? `Session ${timeEntries.length - index}` : 'Active'}
                                                                            </Badge>
                                                                            <span className="text-sm text-muted-foreground">
                                                                                {start.toLocaleDateString('en-US', { 
                                                                                    weekday: 'short', 
                                                                                    month: 'short', 
                                                                                    day: 'numeric',
                                                                                    year: 'numeric'
                                                                                })}
                                                                            </span>
                                                                        </div>
                                                                        <div className="grid grid-cols-3 gap-4 text-sm">
                                                                            <div>
                                                                                <p className="text-muted-foreground">Start Time</p>
                                                                                <p className="font-medium">
                                                                                    {start.toLocaleTimeString('en-US', { 
                                                                                        hour: '2-digit', 
                                                                                        minute: '2-digit'
                                                                                    })}
                                                                                </p>
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-muted-foreground">End Time</p>
                                                                                <p className="font-medium">
                                                                                    {end 
                                                                                        ? end.toLocaleTimeString('en-US', { 
                                                                                            hour: '2-digit', 
                                                                                            minute: '2-digit'
                                                                                        })
                                                                                        : '—'
                                                                                    }
                                                                                </p>
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-muted-foreground">Duration</p>
                                                                                <p className="font-medium font-mono">
                                                                                    {hours}h {mins}m {secs}s
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        
                                                                        {/* Cost Display */}
                                                                        {end && entry.employee?.hourly_rate && (() => {
                                                                            const entryHours = durationMins / 60;
                                                                            const entryCost = entryHours * entry.employee.hourly_rate;
                                                                            return (
                                                                                <div className="mt-3 pt-3 border-t">
                                                                                    <div className="flex items-center justify-between">
                                                                                        <span className="text-xs text-muted-foreground">Hourly Rate:</span>
                                                                                        <span className="text-sm font-medium">₹{entry.employee.hourly_rate.toFixed(2)}/hr</span>
                                                                                    </div>
                                                                                    <div className="flex items-center justify-between mt-1">
                                                                                        <span className="text-xs text-muted-foreground">Amount:</span>
                                                                                        <span className="text-sm font-semibold text-primary">₹{entryCost.toFixed(2)}</span>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })()}
                                                                        
                                                                        {/* Session Notes */}
                                                                        {entry.notes && (
                                                                            <div className="mt-3 pt-3 border-t">
                                                                                <p className="text-xs text-muted-foreground mb-1">Session Notes</p>
                                                                                <p className="text-sm">{entry.notes}</p>
                                                                            </div>
                                                                        )}
                                                                        
                                                                        {/* Attachments */}
                                                                        {entry.attachments && entry.attachments.length > 0 && (
                                                                            <div className="mt-3 pt-3 border-t">
                                                                                <p className="text-xs text-muted-foreground mb-2">Attachments</p>
                                                                                <div className="flex flex-wrap gap-2">
                                                                                    {entry.attachments.map((attachment: string, i: number) => (
                                                                                        <a
                                                                                            key={i}
                                                                                            href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/attachments/${attachment}`}
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            className="flex items-center gap-1 text-xs bg-muted px-2 py-1 rounded hover:bg-muted/80"
                                                                                        >
                                                                                            <Paperclip className="h-3 w-3" />
                                                                                            {attachment.split('/').pop()}
                                                                                        </a>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </ScrollArea>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center p-8">
                        <div className="text-center max-w-md">
                            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted/50 flex items-center justify-center">
                                <FileText className="h-10 w-10 text-muted-foreground/50" />
                            </div>
                            <h3 className="text-xl font-semibold text-foreground mb-2">Select a Process</h3>
                            <p className="text-muted-foreground mb-6">
                                Choose a process from the sidebar to view its details, track time, and manage your work.
                            </p>
                            
                            {/* Quick Stats */}
                            {processes.length > 0 && (
                                <div className="grid grid-cols-4 gap-4 pt-6 border-t">
                                    <div className="text-center">
                                        <p className="text-2xl font-bold text-primary">{processes.length}</p>
                                        <p className="text-xs text-muted-foreground">Total Assigned</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-2xl font-bold text-red-500">{activeTimers.length}</p>
                                        <p className="text-xs text-muted-foreground">Active Timers</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-2xl font-bold text-yellow-600">
                                            {processes.filter(p => {
                                                const a = p.assignments?.find(a => a.contributor_id === user?.id);
                                                return a?.status === 'pending' || a?.status === 'in_progress';
                                            }).length}
                                        </p>
                                        <p className="text-xs text-muted-foreground">In Progress</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-2xl font-bold text-green-600">
                                            {processes.filter(p => {
                                                const a = p.assignments?.find(a => a.contributor_id === user?.id);
                                                return a?.status === 'completed';
                                            }).length}
                                        </p>
                                        <p className="text-xs text-muted-foreground">Completed</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Stop Timer Dialog */}
            {activeTimer && (
                <StopTimerDialog
                    open={stopTimerDialogOpen}
                    onOpenChange={setStopTimerDialogOpen}
                    timeEntryId={activeTimer}
                    processName={(() => {
                        const timer = activeTimers.find(t => t.id === activeTimer);
                        const jp = timer?.job_process_assignment?.job_process;
                        return jp ? getJobProcessDisplayName(
                            jp.process?.name ?? 'Process', 
                            { isRevision: jp.is_revision, revisionNumber: jp.revision_number }
                        ) : 'Process';
                    })()}
                    elapsedTime={(() => {
                        const timer = activeTimers.find(t => t.id === activeTimer);
                        if (!timer) return '00:00:00';
                        
                        const accumulatedSeconds = (timer.accumulated_duration_minutes || 0) * 60;
                        
                        // If paused, use accumulated time only
                        if (timer.paused_at) {
                            return formatElapsedTime(accumulatedSeconds);
                        } else {
                            // If running, add current session time to accumulated
                            const start = new Date(timer.start_time).getTime();
                            const currentSessionSeconds = Math.floor((Date.now() - start) / 1000);
                            return formatElapsedTime(accumulatedSeconds + currentSessionSeconds);
                        }
                    })()}
                    onSuccess={() => {
                        handleTimerStopped(activeTimer);
                    }}
                />
            )}

            {/* Submit Process Dialog */}
            {selectedProcess && selectedAssignment && (
                <SubmitProcessDialog
                    open={submitProcessDialogOpen}
                    onOpenChange={setSubmitProcessDialogOpen}
                    processId={selectedProcess.id}
                    processName={getJobProcessDisplayName(selectedProcess.process?.name ?? 'Process', { isRevision: selectedProcess.is_revision, revisionNumber: selectedProcess.revision_number })}
                    jobName={selectedProcess.job?.job_name || 'Job'}
                    clientName={selectedProcess.job?.client?.company_name || 'Client'}
                    assignmentId={selectedAssignment.id}
                    onSuccess={handleProcessSubmitted}
                />
            )}

            <AlertDialog open={revisionConfirmOpen} onOpenChange={setRevisionConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Create next revision?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will create a new revision for this completed process and assign it to you.
                            You can create revisions multiple times with no limit.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={creatingRevision}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(event) => {
                                event.preventDefault();
                                if (!creatingRevision) {
                                    void handleCreateRevision();
                                }
                            }}
                            disabled={creatingRevision}
                        >
                            {creatingRevision ? 'Creating...' : 'Confirm Revision'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

        </div>
    );
}
