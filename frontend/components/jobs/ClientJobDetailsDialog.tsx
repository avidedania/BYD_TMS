"use client";

import { useState, useEffect } from "react";
import { Loader2, FileText, Calendar, Briefcase, CheckCircle, CheckCircle2, Circle, MessageSquare, Paperclip, XCircle } from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UnifiedAttachmentList } from "@/components/attachments/UnifiedAttachmentList";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { CommentSection } from "@/components/comments/CommentSection";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface ClientJobDetailsDialogProps {
    open: boolean;
    onClose: () => void;
    job: any;
}

const statusColors: Record<string, string> = {
    active: "default",
    on_hold: "secondary",
    completed: "outline",
    cancelled: "destructive",
};

const slash = "/";
const CLS = {
    headerBg: "bg-muted" + slash + "20",
    progressCard: "bg-muted" + slash + "40",
    doneIcon: "bg-green-100 dark:bg-green-900" + slash + "30 text-green-600 dark:text-green-400",
    reviewIcon: "bg-blue-100 dark:bg-blue-900" + slash + "30 text-blue-600 dark:text-blue-400",
    approveBtn: "text-green-600 hover:bg-green-50 dark:hover:bg-green-900" + slash + "20 border-green-200",
    rejectBtn: "text-red-600 hover:bg-red-50 dark:hover:bg-red-900" + slash + "20 border-red-200",
    rejectBox: "bg-red-50 dark:bg-red-900" + slash + "20 border border-red-200 dark:border-red-800",
    taskRow: "bg-muted" + slash + "50 hover:bg-muted" + slash + "70",
    fillBlue: "fill-blue-200 dark:fill-blue-900" + slash + "50",
};

export function ClientJobDetailsDialog({ open, onClose, job }: ClientJobDetailsDialogProps) {
    const [fullJob, setFullJob] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [rejectingProcessId, setRejectingProcessId] = useState<string | null>(null);
    const [rejectionComment, setRejectionComment] = useState("");
    const [activeCommentProcessId, setActiveCommentProcessId] = useState<string | null>(null);
    const [refreshAttachments, setRefreshAttachments] = useState(0);
    const [selectedTask, setSelectedTask] = useState<any>(null);

    const fetchJobDetails = async (silent = false) => {
        if (!job?.id) return;
        if (!silent) setLoading(true);
        try {
            // Fetch job metadata and tasks from jobs API; processes from job-processes API
            // so process list and status match My Jobs exactly (same API as client_dashboard/jobs)
            const [jobRes, processesRes] = await Promise.all([
                fetch(`/api/jobs/${job.id}`),
                fetch(`/api/job-processes?job_id=${job.id}`),
            ]);
            const jobData = await jobRes.json();
            const processesData = await processesRes.json();

            if (jobData.success && processesData.success) {
                const jobPayload = jobData.data || {};
                const processesList = processesData.data || [];
                // Use job-processes API for the list so status (completed, in progress, etc.) and
                // comments/revisions match what My Jobs shows
                setFullJob({
                    ...jobPayload,
                    job_processes: processesList,
                });
            } else if (jobData.success) {
                setFullJob(jobData.data);
            }
        } catch (error) {
            console.error("Error fetching job details:", error);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        if (open && job) {
            setFullJob(job);
            fetchJobDetails();
        }
    }, [open, job]);

    // Live refresh: poll for updated data while dialog is open (no manual refresh needed)
    const POLL_INTERVAL_MS = 5000;
    useEffect(() => {
        if (!open || !job?.id) return;
        const intervalId = setInterval(() => fetchJobDetails(true), POLL_INTERVAL_MS);
        return () => clearInterval(intervalId);
    }, [open, job?.id]);

    const handleProcessAction = async (processId: string, action: 'approve' | 'reject', comment?: string) => {
        try {
            const status = action === 'approve' ? 'approved' : 'revision_requested';
            const response = await fetch(`/api/job-processes/${processId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, comment })
            });
            const data = await response.json();
            if (data.success) {
                toast.success(`Process ${action === 'approve' ? 'approved' : 'rejected'}`);
                setRejectingProcessId(null);
                setRejectionComment("");
                fetchJobDetails();
            } else {
                toast.error(data.error || `Failed to ${action} process`);
            }
        } catch (error) {
            console.error(`Error ${action}ing process:`, error);
            toast.error(`Failed to ${action} process`);
        }
    };

    if (!job) return null;

    const displayJob = fullJob || job;

    const formatDate = (date: string | null) => {
        if (!date) return "Not set";
        return new Date(date).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    const formatDateTime = (date: string) => {
        return new Date(date).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    /** Format status for display (no regex in JSX to avoid parser issues) */
    const formatStatus = (s: string) => (s || "").split("_").join(" ");

    const toPercent = (a: number, b: number) => (b > 0 ? (a * 100) / b : 0);

    const jobProcesses = displayJob.job_processes || [];
    const completedStages = jobProcesses.filter(
        (jp: any) => jp.status === "completed" || jp.status === "approved"
    ).length;
    const totalStages = jobProcesses.length;
    const overallProgressPercent = toPercent(completedStages, totalStages);

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
                <DialogHeader className={cn("px-6 pt-6 pb-4 shrink-0 border-b", CLS.headerBg)}>
                    <div className="flex items-center justify-between gap-4 pr-8">
                        <div className="min-w-0">
                            <DialogTitle className="text-xl font-bold truncate">{displayJob.job_name}</DialogTitle>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                {displayJob.job_number && (
                                    <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                                        {displayJob.job_number}
                                    </span>
                                )}
                            </div>
                        </div>
                        <Badge
                            variant={statusColors[displayJob.status || "active"] as any}
                            className={cn(
                                "shrink-0 text-xs font-medium capitalize",
                                (displayJob.status || "active") === "active" && "bg-primary text-primary-foreground"
                            )}
                        >
                            {formatStatus(displayJob.status || "active")}
                        </Badge>
                    </div>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-16 shrink-0">
                        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto">
                        <div className="px-6 py-5 space-y-6">
                            {totalStages > 0 && (
                                <div className={cn("rounded-xl p-4 border", CLS.progressCard)}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-medium text-foreground">
                                            Overall progress
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            {completedStages} of {totalStages} stages complete
                                        </span>
                                    </div>
                                    <Progress value={overallProgressPercent} className="h-2" />
                                </div>
                            )}

                            <div className="rounded-xl border bg-card p-4 space-y-4">
                                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <FileText className="h-4 w-4 text-primary" />
                                    Project details
                                </div>
                                {displayJob.description && (
                                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                                        {displayJob.description}
                                    </p>
                                )}
                                <div className="flex flex-wrap gap-6 pt-2 border-t">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">Start</span>
                                        <span className="text-sm font-medium">{formatDate(displayJob.start_date)}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">End</span>
                                        <span className="text-sm font-medium">{formatDate(displayJob.end_date)}</span>
                                    </div>
                                </div>
                            </div>

                            {jobProcesses.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                        <Briefcase className="h-4 w-4 text-primary" />
                                        Progress by stage
                                    </div>
                                    {jobProcesses
                                        .sort((a: any, b: any) => {
                                            const seqA = a.process_lookup?.sequence_number ?? a.process?.sequence_number ?? 0;
                                            const seqB = b.process_lookup?.sequence_number ?? b.process?.sequence_number ?? 0;
                                            return seqA - seqB;
                                        })
                                        .map((jp: any) => {
                                            const processTasks = displayJob.tasks?.filter((t: any) => t.process_id === jp.id) || [];
                                            const completedTasks = processTasks.filter((t: any) => t.status === "completed").length;
                                            const totalTasks = processTasks.length;
                                            const progressPercent = toPercent(completedTasks, totalTasks);
                                            const isDone = jp.status === "completed" || jp.status === "approved";
                                            const needsReview = jp.status === "submitted_to_client";

                                            return (
                                                <div key={jp.id} className="rounded-xl border bg-card overflow-hidden">
                                                    <div className="p-4">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="flex items-start gap-3 min-w-0 flex-1">
                                                                <div
                                                                    className={cn(
                                                                        "h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0",
                                                                        isDone && CLS.doneIcon,
                                                                        needsReview && CLS.reviewIcon,
                                                                        !isDone && !needsReview && "bg-muted text-muted-foreground"
                                                                    )}
                                                                >
                                                                    {isDone ? (
                                                                        <CheckCircle2 className="h-5 w-5" />
                                                                    ) : (
                                                                        <Circle className="h-4 w-4" />
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="font-medium text-foreground">
                                                                        {jp.process_lookup?.name || jp.process?.name || "Stage"}
                                                                    </p>
                                                                    {(jp.process_lookup?.description || jp.process?.description) && (
                                                                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                                                            {jp.process_lookup?.description || jp.process?.description}
                                                                        </p>
                                                                    )}
                                                                    {totalTasks > 0 && (
                                                                        <div className="mt-2">
                                                                            <Progress value={progressPercent} className="h-1.5" />
                                                                            <p className="text-xs text-muted-foreground mt-1">
                                                                                {completedTasks} of {totalTasks} tasks
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                                <Badge
                                                                    variant={isDone ? "default" : "outline"}
                                                                    className={cn(
                                                                        "text-xs capitalize",
                                                                        isDone && "bg-green-600 hover:bg-green-700"
                                                                    )}
                                                                >
                                                                    {formatStatus(jp.status)}
                                                                </Badge>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-8 w-8"
                                                                    onClick={() => setActiveCommentProcessId(jp.id)}
                                                                >
                                                                    <MessageSquare className="h-4 w-4" />
                                                                </Button>
                                                                {needsReview && (
                                                                    <div className="flex gap-1.5">
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className={cn("h-8 px-2.5 border-green-200", CLS.approveBtn)}
                                                                            onClick={() => handleProcessAction(jp.id, "approve")}
                                                                        >
                                                                            <CheckCircle className="h-3.5 w-3.5 mr-1" /> Approve
                                                                        </Button>
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className={cn("h-8 px-2.5 border-red-200", CLS.rejectBtn)}
                                                                            onClick={() => setRejectingProcessId(jp.id)}
                                                                        >
                                                                            <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                                                                        </Button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {rejectingProcessId === jp.id && (
                                                            <div className={cn("mt-4 p-3 rounded-lg space-y-2", CLS.rejectBox)}>
                                                                <p className="text-xs font-medium text-red-700 dark:text-red-400">Reason for rejection (optional)</p>
                                                                <Textarea
                                                                    placeholder="What needs to be changed?"
                                                                    value={rejectionComment}
                                                                    onChange={(e) => setRejectionComment(e.target.value)}
                                                                    className="min-h-[72px] text-sm"
                                                                />
                                                                <div className="flex gap-2 justify-end">
                                                                    <Button variant="ghost" size="sm" onClick={() => { setRejectingProcessId(null); setRejectionComment(""); }}>
                                                                        Cancel
                                                                    </Button>
                                                                    <Button size="sm" variant="destructive" onClick={() => handleProcessAction(jp.id, "reject", rejectionComment)}>
                                                                        Confirm rejection
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {processTasks.length > 0 && (
                                                            <div className="mt-4 pt-4 border-t space-y-2">
                                                                {processTasks.map((task: any) => (
                                                                    <div
                                                                        key={task.id}
                                                                        className={cn("flex items-center justify-between gap-2 p-2.5 rounded-lg cursor-pointer transition-colors", CLS.taskRow)}
                                                                        onClick={() => setSelectedTask(task)}
                                                                    >
                                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                                            {task.status === "completed" ? (
                                                                                <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                                                                            ) : task.status === "in_progress" ? (
                                                                                <Circle className={cn("h-4 w-4 text-blue-500 flex-shrink-0", CLS.fillBlue)} />
                                                                            ) : (
                                                                                <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                                            )}
                                                                            <span className={cn("text-sm truncate", task.status === "completed" && "text-muted-foreground line-through")}>
                                                                                {task.task_name}
                                                                            </span>
                                                                            {task.task_assignments?.[0]?.employee && (
                                                                                <span className="text-xs text-muted-foreground truncate hidden sm:inline">
                                                                                    · {task.task_assignments[0].employee.full_name}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <Badge variant="outline" className="text-xs capitalize flex-shrink-0">
                                                                            {formatStatus(task.status)}
                                                                        </Badge>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                        {processTasks.length === 0 && (
                                                            <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">No tasks in this stage yet</p>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                            )}

                            <Card className="border shadow-none bg-muted/20">
                                <CardHeader className="pb-3 border-b bg-card/50">
                                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                        <Paperclip className="h-4 w-4 text-primary" />
                                        Project Attachments
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 max-h-[300px] overflow-y-auto">
                                    <UnifiedAttachmentList jobId={displayJob.id} />
                                </CardContent>
                            </Card>

                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground pt-4 border-t">
                                <span>Created {formatDateTime(displayJob.created_at)}</span>
                                {displayJob.updated_at && (
                                    <span>Updated {formatDateTime(displayJob.updated_at)}</span>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>

            <Dialog open={!!activeCommentProcessId} onOpenChange={(open) => !open && setActiveCommentProcessId(null)}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Process Discussion</DialogTitle>
                    </DialogHeader>
                    {activeCommentProcessId && (
                        <CommentSection jobProcessId={activeCommentProcessId} />
                    )}
                </DialogContent>
            </Dialog>

            {selectedTask && (
                <TaskDetailsDialog
                    open={!!selectedTask}
                    onClose={() => setSelectedTask(null)}
                    task={selectedTask}
                    viewMode="client"
                />
            )}
        </Dialog>
    );
}
