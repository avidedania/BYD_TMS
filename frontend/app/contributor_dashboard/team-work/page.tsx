"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Search,
    Briefcase,
    Building2,
    ChevronRight,
    ArrowLeft,
    Loader2,
    FileText,
    Users,
    Clock,
    Calendar,
    MessageSquare,
    Paperclip,
    Eye,
    CheckCircle2,
    Circle,
    AlertTriangle,
    History,
    Download,
    File,
    Image as ImageIcon,
    FileVideo,
    FileAudio
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getJobProcessDisplayName } from "@/lib/process-display";

interface Job {
    id: string;
    job_name: string;
    job_number: string;
    client?: {
        id: string;
        company_name: string;
    };
    job_processes?: JobProcess[];
}

interface JobProcess {
    id: string;
    status: string;
    is_revision?: boolean;
    revision_number?: number | null;
    process?: {
        id: string;
        name: string;
        sequence_number: number;
    };
    assignments?: Assignment[];
}

interface Assignment {
    id: string;
    contributor_id: string;
    status: string;
    progress: number;
    priority?: string;
    description?: string;
    start_date?: string;
    end_date?: string;
    contributor?: {
        id: string;
        full_name: string;
        email?: string;
    };
}

interface Comment {
    id: string;
    comment_text?: string;
    created_at: string;
    user_name?: string;
}

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    notes?: string;
    attachments?: string[];
    employee?: {
        full_name: string;
        hourly_rate?: number;
    };
}

interface Attachment {
    id: string;
    file_name: string;
    file_size?: number;
    file_type?: string;
    storage_path: string;
    created_at?: string;
    uploaded_by?: string;
    source?: string; // Where this attachment came from (time_entry, completion, etc.)
}

export default function TeamWorkPage() {
    const router = useRouter();
    const { user } = useAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    
    // Navigation state
    const [selectedJob, setSelectedJob] = useState<Job | null>(null);
    const [selectedProcess, setSelectedProcess] = useState<JobProcess | null>(null);
    
    // Dialog state
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("details");
    
    // Process details data
    const [comments, setComments] = useState<Comment[]>([]);
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);
    const [loadingAttachments, setLoadingAttachments] = useState(false);

    useEffect(() => {
        if (!user) return;
        fetchJobs();
    }, [user]);

    const fetchJobs = async () => {
        if (!user?.id) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const assignRes = await fetch('/api/job-process-assignments?limit=1', { credentials: 'include' });
            const assignData = await assignRes.json();
            const hasAssignments = assignData.success && (assignData.data?.length ?? 0) > 0;
            if (!hasAssignments) {
                router.replace('/contributor_dashboard');
                setLoading(false);
                return;
            }
            const res = await fetch('/api/jobs?include_processes=true&include_assignments=true', { credentials: 'include' });
            const data = await res.json();
            if (!data.success) {
                setJobs([]);
                setLoading(false);
                return;
            }
            const allJobs = data.data || [];
            const myId = user.id;
            const filtered = allJobs.filter((job: Job) =>
                job.job_processes?.some((jp: JobProcess) =>
                    jp.assignments?.some((a: Assignment) => a.contributor_id === myId)
                )
            );
            setJobs(filtered);
        } catch (error) {
            console.error('Error fetching jobs:', error);
            setJobs([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchComments = async (processId: string) => {
        setLoadingComments(true);
        try {
            const res = await fetch(`/api/comments?job_process_id=${processId}`, {
                headers: user?.id ? { 'x-user-id': user.id } : {}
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
    };

    const fetchTimeEntries = async (processId: string) => {
        setLoadingTimeEntries(true);
        try {
            const res = await fetch(`/api/time-entries?job_process_id=${processId}`);
            const data = await res.json();
            if (data.success) {
                const entries = data.data || [];
                setTimeEntries(entries);
                // Now fetch all attachments including from these time entries
                fetchAllAttachments(processId, entries);
            }
        } catch (error) {
            console.error('Error fetching time entries:', error);
        } finally {
            setLoadingTimeEntries(false);
        }
    };

    const fetchAllAttachments = async (processId: string, timeEntriesData: any[]) => {
        setLoadingAttachments(true);
        try {
            // Fetch attachments from multiple sources
            const allAttachments: Attachment[] = [];
            
            // 1. Fetch from attachments table (if any are linked to this process)
            try {
                const attRes = await fetch(`/api/attachments?job_process_id=${processId}`);
                const attData = await attRes.json();
                if (attData.success && attData.data) {
                    attData.data.forEach((att: any) => {
                        allAttachments.push({
                            ...att,
                            source: 'Process'
                        });
                    });
                }
            } catch (e) {
                console.log('No process attachments found');
            }
            
            // 2. Get attachments from time entries
            timeEntriesData.forEach((entry: any) => {
                if (entry.attachments && Array.isArray(entry.attachments)) {
                    entry.attachments.forEach((path: string, idx: number) => {
                        const fileName = path.split('/').pop() || `attachment-${idx}`;
                        allAttachments.push({
                            id: `time-${entry.id}-${idx}`,
                            file_name: fileName,
                            storage_path: path,
                            source: 'Time Log',
                            created_at: entry.end_time || entry.start_time
                        });
                    });
                }
            });
            
            // 3. Fetch completion attachments from assignments
            try {
                const assignRes = await fetch(`/api/job-process-assignments?job_process_id=${processId}`);
                const assignData = await assignRes.json();
                if (assignData.success && assignData.data) {
                    assignData.data.forEach((assignment: any) => {
                        if (assignment.completion_attachments && Array.isArray(assignment.completion_attachments)) {
                            assignment.completion_attachments.forEach((path: string, idx: number) => {
                                const fileName = path.split('/').pop() || `attachment-${idx}`;
                                allAttachments.push({
                                    id: `completion-${assignment.id}-${idx}`,
                                    file_name: fileName,
                                    storage_path: path,
                                    source: 'Completion',
                                    created_at: assignment.completed_at || assignment.updated_at
                                });
                            });
                        }
                    });
                }
            } catch (e) {
                console.log('No assignment attachments found');
            }
            
            // Remove duplicates by storage_path
            const uniqueAttachments = allAttachments.filter((att, index, self) => 
                index === self.findIndex(a => a.storage_path === att.storage_path)
            );
            
            setAttachments(uniqueAttachments);
        } catch (error) {
            console.error('Error fetching attachments:', error);
        } finally {
            setLoadingAttachments(false);
        }
    };

    const handleViewProcess = (process: JobProcess) => {
        setSelectedProcess(process);
        setDetailsDialogOpen(true);
        setActiveTab("details");
        setAttachments([]); // Reset attachments
        fetchComments(process.id);
        fetchTimeEntries(process.id); // This will also fetch attachments after time entries load
    };
    
    const getFileIcon = (fileType: string) => {
        if (fileType.startsWith('image/')) return <ImageIcon className="h-4 w-4" />;
        if (fileType.startsWith('video/')) return <FileVideo className="h-4 w-4" />;
        if (fileType.startsWith('audio/')) return <FileAudio className="h-4 w-4" />;
        return <File className="h-4 w-4" />;
    };
    
    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };
    
    const getStorageUrl = (path: string) => {
        return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/attachments/${path}`;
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

    const getStatusBadgeVariant = (status: string) => {
        switch (status) {
            case 'completed': return 'default';
            case 'in_progress': return 'secondary';
            case 'blocked': return 'destructive';
            default: return 'outline';
        }
    };

    // Filter jobs
    const filteredJobs = jobs.filter(job => {
        const matchesSearch = 
            job.job_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            job.job_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (job.client?.company_name || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSearch;
    });

    // Count contributors for a job
    const getContributorCount = (job: Job) => {
        const contributorIds = new Set<string>();
        job.job_processes?.forEach(jp => {
            jp.assignments?.forEach(a => {
                if (a.contributor_id) contributorIds.add(a.contributor_id);
            });
        });
        return contributorIds.size;
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                    <Users className="h-6 w-6" />
                    Team Work
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                    View what your team members are working on (read-only)
                </p>
            </div>

            {/* Back button when viewing a job's processes */}
            {selectedJob && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedJob(null)}
                    className="gap-2"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Jobs
                </Button>
            )}

            {/* Search */}
            {!selectedJob && (
                <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search jobs, clients..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                    />
                </div>
            )}

            {/* Content */}
            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
            ) : !selectedJob ? (
                /* Jobs List */
                <div className="grid gap-4">
                    {filteredJobs.length === 0 ? (
                        <div className="text-center py-20">
                            <Briefcase className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                            <p className="text-muted-foreground">No jobs found</p>
                        </div>
                    ) : (
                        filteredJobs.map(job => {
                            const processCount = job.job_processes?.length || 0;
                            const contributorCount = getContributorCount(job);
                            
                            return (
                                <div
                                    key={job.id}
                                    onClick={() => setSelectedJob(job)}
                                    className="p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                                                <Briefcase className="h-6 w-6 text-primary" />
                                            </div>
                                            <div>
                                                <h3 className="font-semibold">{job.job_name}</h3>
                                                <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5">
                                                    <span className="flex items-center gap-1">
                                                        <Building2 className="h-3.5 w-3.5" />
                                                        {job.client?.company_name || 'No client'}
                                                    </span>
                                                    <span className="text-xs bg-muted px-2 py-0.5 rounded">
                                                        {job.job_number}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-6">
                                            <div className="text-right">
                                                <p className="text-sm font-medium">{processCount} process{processCount !== 1 ? 'es' : ''}</p>
                                                <p className="text-xs text-muted-foreground">{contributorCount} contributor{contributorCount !== 1 ? 's' : ''}</p>
                                            </div>
                                            <ChevronRight className="h-5 w-5 text-muted-foreground" />
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            ) : (
                /* Processes List for Selected Job */
                <div className="space-y-4">
                    {/* Job Header */}
                    <div className="p-4 bg-muted/30 rounded-lg">
                        <h2 className="text-xl font-semibold">{selectedJob.job_name}</h2>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                                <Building2 className="h-4 w-4" />
                                {selectedJob.client?.company_name}
                            </span>
                            <span className="bg-muted px-2 py-0.5 rounded text-xs">
                                {selectedJob.job_number}
                            </span>
                        </div>
                    </div>

                    {/* Processes */}
                    <div className="space-y-3">
                        {(!selectedJob.job_processes || selectedJob.job_processes.length === 0) ? (
                            <div className="text-center py-12">
                                <FileText className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                                <p className="text-muted-foreground">No processes in this job</p>
                            </div>
                        ) : (
                            selectedJob.job_processes.map(process => {
                                const assignments = process.assignments || [];
                                const primaryAssignment = assignments[0];
                                const status = primaryAssignment?.status || 'pending';
                                const progress = primaryAssignment?.progress || 0;
                                
                                return (
                                    <div
                                        key={process.id}
                                        className="p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                                    >
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-3">
                                                {getStatusIcon(status)}
                                                <div>
                                                    <h3 className="font-medium flex items-center gap-2">
                                                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                                                            #{process.process?.sequence_number || '?'}
                                                        </span>
                                                        {getJobProcessDisplayName(
                                                            process.process?.name || 'Process',
                                                            { isRevision: process.is_revision, revisionNumber: process.revision_number }
                                                        )}
                                                        {process.is_revision && (
                                                            <Badge variant="secondary" className="text-xs">Revision</Badge>
                                                        )}
                                                    </h3>
                                                    
                                                    {/* Assigned Contributors */}
                                                    <div className="flex items-center gap-2 mt-2">
                                                        {assignments.length > 0 ? (
                                                            <div className="flex items-center gap-2">
                                                                <div className="flex -space-x-2">
                                                                    {assignments.slice(0, 3).map((a, i) => (
                                                                        <Avatar key={a.id} className="h-6 w-6 border-2 border-background">
                                                                            <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                                                                {(a.contributor?.full_name || 'U').charAt(0)}
                                                                            </AvatarFallback>
                                                                        </Avatar>
                                                                    ))}
                                                                </div>
                                                                <span className="text-sm text-muted-foreground">
                                                                    {assignments.map(a => a.contributor?.full_name).filter(Boolean).join(', ')}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-sm text-muted-foreground">Unassigned</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-4">
                                                <div className="text-right">
                                                    <Badge variant={getStatusBadgeVariant(status) as any} className="capitalize">
                                                        {status.replace('_', ' ')}
                                                    </Badge>
                                                    <p className="text-xs text-muted-foreground mt-1">{progress}% complete</p>
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleViewProcess(process)}
                                                    className="gap-1"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                    View
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* Process Details Dialog (Read-Only) */}
            <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
                    <DialogHeader className="pb-2">
                        <div className="flex items-center gap-2">
                            <Eye className="h-5 w-5 text-muted-foreground" />
                            <DialogTitle>
                                {selectedProcess && getJobProcessDisplayName(
                                    selectedProcess.process?.name || 'Process',
                                    { isRevision: selectedProcess.is_revision, revisionNumber: selectedProcess.revision_number }
                                )}
                            </DialogTitle>
                            <Badge variant="outline" className="ml-2">View Only</Badge>
                        </div>
                    </DialogHeader>

                    <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
                        <TabsList className="grid w-full grid-cols-4">
                            <TabsTrigger value="details">Details</TabsTrigger>
                            <TabsTrigger value="comments" className="gap-1">
                                <MessageSquare className="h-3.5 w-3.5" />
                                ({comments.length})
                            </TabsTrigger>
                            <TabsTrigger value="time-logs" className="gap-1">
                                <History className="h-3.5 w-3.5" />
                                ({timeEntries.length})
                            </TabsTrigger>
                            <TabsTrigger value="attachments" className="gap-1">
                                <Paperclip className="h-3.5 w-3.5" />
                                ({attachments.length})
                            </TabsTrigger>
                        </TabsList>

                        <div className="flex-1 overflow-y-auto mt-4">
                            {/* Details Tab */}
                            <TabsContent value="details" className="m-0 space-y-4">
                                {selectedProcess && (
                                    <>
                                        {/* Assigned Contributors */}
                                        <div>
                                            <h4 className="text-sm font-medium text-muted-foreground mb-2">Assigned To</h4>
                                            <div className="space-y-2">
                                                {(selectedProcess.assignments || []).map(assignment => (
                                                    <div key={assignment.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                                                        <Avatar className="h-10 w-10">
                                                            <AvatarFallback className="bg-primary/10 text-primary">
                                                                {(assignment.contributor?.full_name || 'U').charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex-1">
                                                            <p className="font-medium">{assignment.contributor?.full_name || 'Unknown'}</p>
                                                            <p className="text-xs text-muted-foreground">{assignment.contributor?.email}</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <Badge variant={getStatusBadgeVariant(assignment.status) as any} className="capitalize">
                                                                {assignment.status?.replace('_', ' ') || 'pending'}
                                                            </Badge>
                                                            <p className="text-xs text-muted-foreground mt-1">{assignment.progress || 0}%</p>
                                                        </div>
                                                    </div>
                                                ))}
                                                {(!selectedProcess.assignments || selectedProcess.assignments.length === 0) && (
                                                    <p className="text-sm text-muted-foreground">No contributors assigned</p>
                                                )}
                                            </div>
                                        </div>

                                        <Separator />

                                        {/* Info Grid */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-3 border rounded-lg">
                                                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                                                    <Calendar className="h-4 w-4" />
                                                    <span className="text-xs font-medium">Start Date</span>
                                                </div>
                                                <p className="font-medium">
                                                    {selectedProcess.assignments?.[0]?.start_date
                                                        ? new Date(selectedProcess.assignments[0].start_date).toLocaleDateString()
                                                        : 'Not set'}
                                                </p>
                                            </div>
                                            <div className="p-3 border rounded-lg">
                                                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                                                    <Calendar className="h-4 w-4" />
                                                    <span className="text-xs font-medium">End Date</span>
                                                </div>
                                                <p className="font-medium">
                                                    {selectedProcess.assignments?.[0]?.end_date
                                                        ? new Date(selectedProcess.assignments[0].end_date).toLocaleDateString()
                                                        : 'Not set'}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Description */}
                                        {selectedProcess.assignments?.[0]?.description && (
                                            <div>
                                                <h4 className="text-sm font-medium text-muted-foreground mb-2">Notes</h4>
                                                <p className="text-sm bg-muted/30 rounded-lg p-3">
                                                    {selectedProcess.assignments[0].description}
                                                </p>
                                            </div>
                                        )}

                                        {/* Completed Process Attachments & Notes */}
                                        {(() => {
                                            const completedAssignments = (selectedProcess.assignments || []).filter(
                                                (a: any) => a.status === 'completed' && (a.completion_notes || (a.completion_attachments && a.completion_attachments.length > 0))
                                            );
                                            
                                            if (completedAssignments.length === 0) return null;
                                            
                                            return (
                                                <>
                                                    <Separator />
                                                    <div>
                                                        <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                                                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                                                            Completion Details
                                                        </h4>
                                                        <div className="space-y-4">
                                                            {completedAssignments.map((assignment: any, idx: number) => (
                                                                <div key={assignment.id || idx} className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30 rounded-lg p-4">
                                                                    <div className="flex items-start justify-between mb-2">
                                                                        <div className="flex items-center gap-2">
                                                                            <Avatar className="h-8 w-8">
                                                                                <AvatarFallback className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 text-xs">
                                                                                    {(assignment.contributor?.full_name || 'U').charAt(0)}
                                                                                </AvatarFallback>
                                                                            </Avatar>
                                                                            <div>
                                                                                <p className="text-sm font-medium">{assignment.contributor?.full_name || 'Unknown'}</p>
                                                                                <p className="text-xs text-muted-foreground">
                                                                                    Completed {assignment.completed_at 
                                                                                        ? new Date(assignment.completed_at).toLocaleDateString('en-US', { 
                                                                                            year: 'numeric', 
                                                                                            month: 'short', 
                                                                                            day: 'numeric',
                                                                                            hour: '2-digit',
                                                                                            minute: '2-digit'
                                                                                        })
                                                                                        : 'recently'}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        <Badge variant="default" className="bg-green-500">
                                                                            Completed
                                                                        </Badge>
                                                                    </div>
                                                                    
                                                                    {/* Completion Notes */}
                                                                    {assignment.completion_notes && (
                                                                        <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-900/30">
                                                                            <p className="text-xs font-medium text-muted-foreground mb-2">Completion Notes</p>
                                                                            <p className="text-sm bg-white dark:bg-background rounded p-2 border border-green-100 dark:border-green-900/20">
                                                                                {assignment.completion_notes}
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                    
                                                                    {/* Completion Attachments */}
                                                                    {assignment.completion_attachments && Array.isArray(assignment.completion_attachments) && assignment.completion_attachments.length > 0 && (
                                                                        <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-900/30">
                                                                            <p className="text-xs font-medium text-muted-foreground mb-2">Completion Attachments</p>
                                                                            <div className="flex flex-wrap gap-2">
                                                                                {assignment.completion_attachments.map((path: string, attIdx: number) => {
                                                                                    const fileName = path.split('/').pop() || `attachment-${attIdx}`;
                                                                                    const fileUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/attachments/${path}`;
                                                                                    return (
                                                                                        <a
                                                                                            key={attIdx}
                                                                                            href={fileUrl}
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            className="inline-flex items-center gap-2 text-sm bg-white dark:bg-background hover:bg-green-50 dark:hover:bg-green-950/30 border border-green-200 dark:border-green-900/30 px-3 py-2 rounded-lg transition-colors"
                                                                                        >
                                                                                            {getFileIcon(assignment.completion_attachments?.[attIdx] || '')}
                                                                                            <span className="max-w-[150px] truncate">{fileName}</span>
                                                                                            <Download className="h-3 w-3 text-muted-foreground" />
                                                                                        </a>
                                                                                    );
                                                                                })}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </>
                                )}
                            </TabsContent>

                            {/* Comments Tab */}
                            <TabsContent value="comments" className="m-0">
                                {loadingComments ? (
                                    <div className="flex justify-center py-8">
                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                    </div>
                                ) : comments.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-30" />
                                        <p>No comments yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {comments.map(comment => (
                                            <div key={comment.id} className="flex gap-3">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                                        {(comment.user_name || 'U').charAt(0)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="font-medium text-sm">{comment.user_name || 'Unknown'}</span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {new Date(comment.created_at).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm bg-muted/50 rounded-lg px-3 py-2">
                                                        {comment.comment_text}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </TabsContent>

                            {/* Time Logs Tab */}
                            <TabsContent value="time-logs" className="m-0">
                                {loadingTimeEntries ? (
                                    <div className="flex justify-center py-8">
                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                    </div>
                                ) : timeEntries.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <Clock className="h-10 w-10 mx-auto mb-2 opacity-30" />
                                        <p>No time entries yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {/* Summary */}
                                        {(() => {
                                            const totalMinutes = timeEntries
                                                .filter(e => e.end_time)
                                                .reduce((acc, entry) => {
                                                    const start = new Date(entry.start_time);
                                                    const end = new Date(entry.end_time!);
                                                    return acc + Math.floor((end.getTime() - start.getTime()) / (1000 * 60));
                                                }, 0);
                                            const hours = Math.floor(totalMinutes / 60);
                                            const mins = totalMinutes % 60;
                                            
                                            return (
                                                <div className="bg-primary/5 rounded-lg p-4 border border-primary/20 mb-4">
                                                    <p className="text-sm text-muted-foreground">Total Time Logged</p>
                                                    <p className="text-2xl font-bold text-primary">{hours}h {mins}m</p>
                                                </div>
                                            );
                                        })()}

                                        {timeEntries.map(entry => {
                                            const start = new Date(entry.start_time);
                                            const end = entry.end_time ? new Date(entry.end_time) : null;
                                            const durationMs = end ? end.getTime() - start.getTime() : 0;
                                            const durationMins = Math.floor(durationMs / (1000 * 60));
                                            const hours = Math.floor(durationMins / 60);
                                            const mins = durationMins % 60;

                                            return (
                                                <div key={entry.id} className="p-3 border rounded-lg">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="flex items-center gap-2">
                                                            <Avatar className="h-6 w-6">
                                                                <AvatarFallback className="text-xs">
                                                                    {(entry.employee?.full_name || 'U').charAt(0)}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <span className="text-sm font-medium">{entry.employee?.full_name}</span>
                                                        </div>
                                                        <Badge variant={end ? "secondary" : "destructive"}>
                                                            {end ? `${hours}h ${mins}m` : 'Active'}
                                                        </Badge>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {start.toLocaleDateString()} • {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        {end && ` - ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                                                    </div>
                                                    {entry.notes && (
                                                        <p className="text-sm mt-2 text-muted-foreground">{entry.notes}</p>
                                                    )}
                                                    {/* Time Entry Attachments */}
                                                    {entry.attachments && entry.attachments.length > 0 && (
                                                        <div className="mt-3 pt-3 border-t">
                                                            <p className="text-xs text-muted-foreground mb-2">Attachments</p>
                                                            <div className="flex flex-wrap gap-2">
                                                                {entry.attachments.map((att, idx) => (
                                                                    <a
                                                                        key={idx}
                                                                        href={getStorageUrl(att)}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="flex items-center gap-1.5 text-xs bg-muted px-2 py-1 rounded hover:bg-muted/80"
                                                                    >
                                                                        <Paperclip className="h-3 w-3" />
                                                                        {att.split('/').pop()}
                                                                    </a>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </TabsContent>

                            {/* Attachments Tab */}
                            <TabsContent value="attachments" className="m-0">
                                {loadingAttachments && loadingTimeEntries ? (
                                    <div className="flex justify-center py-8">
                                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                    </div>
                                ) : attachments.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">
                                        <Paperclip className="h-10 w-10 mx-auto mb-2 opacity-30" />
                                        <p>No attachments yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {/* Summary */}
                                        <div className="bg-primary/5 rounded-lg p-4 border border-primary/20 mb-4">
                                            <p className="text-sm text-muted-foreground">Total Files</p>
                                            <p className="text-2xl font-bold text-primary">{attachments.length}</p>
                                            <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                                                {(() => {
                                                    const images = attachments.filter(a => a.file_type?.startsWith('image/') || a.file_name.match(/\.(jpg|jpeg|png|gif|webp)$/i)).length;
                                                    const pdfs = attachments.filter(a => a.file_type === 'application/pdf' || a.file_name.endsWith('.pdf')).length;
                                                    const others = attachments.length - images - pdfs;
                                                    return (
                                                        <>
                                                            {images > 0 && <span>{images} image{images !== 1 ? 's' : ''}</span>}
                                                            {pdfs > 0 && <span>{pdfs} PDF{pdfs !== 1 ? 's' : ''}</span>}
                                                            {others > 0 && <span>{others} other{others !== 1 ? 's' : ''}</span>}
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                        
                                        {/* Attachments List */}
                                        <div className="space-y-2">
                                            {attachments.map(attachment => {
                                                // Determine file type from name if not provided
                                                const fileType = attachment.file_type || (() => {
                                                    const ext = attachment.file_name.split('.').pop()?.toLowerCase();
                                                    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return 'image/' + ext;
                                                    if (ext === 'pdf') return 'application/pdf';
                                                    if (['mp4', 'webm', 'mov'].includes(ext || '')) return 'video/' + ext;
                                                    return 'application/octet-stream';
                                                })();
                                                
                                                return (
                                                    <a
                                                        key={attachment.id}
                                                        href={getStorageUrl(attachment.storage_path)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors group"
                                                    >
                                                        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                                                            {getFileIcon(fileType)}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="font-medium text-sm truncate">{attachment.file_name}</p>
                                                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                                {attachment.file_size && (
                                                                    <>
                                                                        <span>{formatFileSize(attachment.file_size)}</span>
                                                                        <span>•</span>
                                                                    </>
                                                                )}
                                                                {attachment.source && (
                                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                                                        {attachment.source}
                                                                    </Badge>
                                                                )}
                                                                {attachment.created_at && (
                                                                    <>
                                                                        <span>•</span>
                                                                        <span>{new Date(attachment.created_at).toLocaleDateString()}</span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Download className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                                    </a>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </TabsContent>
                        </div>
                    </Tabs>
                </DialogContent>
            </Dialog>
        </div>
    );
}
