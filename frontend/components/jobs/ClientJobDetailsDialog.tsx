"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, User, Calendar, Clock, FileText, Briefcase, CheckCircle, XCircle, MessageSquare, Circle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { CommentSection } from "@/components/comments/CommentSection";
import { FileUpload } from "@/components/attachments/FileUpload";
import { AttachmentList } from "@/components/attachments/AttachmentList";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";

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

export function ClientJobDetailsDialog({ open, onClose, job }: ClientJobDetailsDialogProps) {
    const [fullJob, setFullJob] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [rejectingProcessId, setRejectingProcessId] = useState<string | null>(null);
    const [rejectionComment, setRejectionComment] = useState("");
    const [activeCommentProcessId, setActiveCommentProcessId] = useState<string | null>(null);
    const [refreshAttachments, setRefreshAttachments] = useState(0);
    const [selectedTask, setSelectedTask] = useState<any>(null);

    useEffect(() => {
        if (open && job) {
            setFullJob(job);
            fetchJobDetails();
        }
    }, [open, job]);

    const fetchJobDetails = async () => {
        if (!job?.id) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/jobs/${job.id}`);
            const data = await res.json();
            if (data.success) {
                setFullJob(data.data);
            }
        } catch (error) {
            console.error("Error fetching job details:", error);
        } finally {
            setLoading(false);
        }
    };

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

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="pb-4 border-b">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <DialogTitle className="text-3xl font-bold mb-2">{displayJob.job_name}</DialogTitle>
                            <DialogDescription className="text-base">
                                Complete project details and progress tracking
                            </DialogDescription>
                        </div>
                        <Badge 
                            variant={statusColors[displayJob.status || 'active'] as any}
                            className="text-sm px-3 py-1.5"
                        >
                            {(displayJob.status || 'active').replace("_", " ").toUpperCase()}
                        </Badge>
                    </div>
                    {displayJob.job_number && (
                        <p className="text-sm font-mono text-muted-foreground mt-2">
                            Project Number: {displayJob.job_number}
                        </p>
                    )}
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-16">
                        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="space-y-6 mt-6">
                        {/* Project Information - Large Card */}
                        <Card className="border-2">
                            <CardHeader className="pb-4">
                                <CardTitle className="text-xl flex items-center gap-2">
                                    <FileText className="h-6 w-6 text-primary" />
                                    Project Information
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                {/* Description */}
                                {displayJob.description && (
                                    <div className="space-y-2">
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Description</p>
                                        <p className="text-base text-foreground leading-relaxed whitespace-pre-wrap">
                                            {displayJob.description}
                                        </p>
                                    </div>
                                )}

                                {/* Dates */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t">
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Calendar className="h-5 w-5 text-muted-foreground" />
                                            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Start Date</p>
                                        </div>
                                        <p className="text-lg font-medium text-foreground">{formatDate(displayJob.start_date)}</p>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Calendar className="h-5 w-5 text-muted-foreground" />
                                            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">End Date</p>
                                        </div>
                                        <p className="text-lg font-medium text-foreground">{formatDate(displayJob.end_date)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Job Progress - Large Card */}
                        {displayJob.job_processes && displayJob.job_processes.length > 0 && (
                            <Card className="border-2">
                                <CardHeader className="pb-4">
                                    <CardTitle className="text-xl flex items-center gap-2">
                                        <Briefcase className="h-6 w-6 text-primary" />
                                        Project Progress
                                    </CardTitle>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        Track progress through each stage of your project
                                    </p>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {displayJob.job_processes
                                            .sort((a: any, b: any) => {
                                                const seqA = a.process_lookup?.sequence_number ?? a.process?.sequence_number ?? 0;
                                                const seqB = b.process_lookup?.sequence_number ?? b.process?.sequence_number ?? 0;
                                                return seqA - seqB;
                                            })
                                            .map((jp: any, index: number, arr: any[]) => {
                                                const processTasks = displayJob.tasks?.filter((t: any) => t.process_id === jp.id) || [];
                                                const completedTasks = processTasks.filter((t: any) => t.status === 'completed').length;
                                                const totalTasks = processTasks.length;
                                                const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
                                                
                                                return (
                                                    <Card key={jp.id} className="border-2 overflow-hidden">
                                                        <CardHeader className="pb-3 bg-muted/30 border-b">
                                                            <div className="flex items-start justify-between gap-4">
                                                                <div className="flex-1">
                                                                    <div className="flex items-center gap-3 mb-2">
                                                                        <div className={`h-8 w-8 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                                                            jp.status === 'completed' || jp.status === 'approved' 
                                                                                ? 'border-green-500 bg-green-50 dark:bg-green-900/20' 
                                                                                : jp.status === 'submitted_to_client'
                                                                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                                                : 'border-primary/50 bg-primary/5'
                                                                        }`}>
                                                                            {jp.status === 'completed' || jp.status === 'approved' ? (
                                                                                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                                                                            ) : (
                                                                                <Circle className="h-4 w-4 text-primary" />
                                                                            )}
                                                                        </div>
                                                                        <div className="flex-1">
                                                                            <CardTitle className="text-lg">{jp.process_lookup?.name || jp.process?.name || 'Process'}</CardTitle>
                                                                            {(jp.process_lookup?.description || jp.process?.description) && (
                                                                                <p className="text-xs text-muted-foreground mt-1">
                                                                                    {jp.process_lookup?.description || jp.process?.description}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {totalTasks > 0 && (
                                                                        <div className="mt-3">
                                                                            <div className="flex items-center justify-between text-sm mb-1">
                                                                                <span className="font-medium text-foreground">
                                                                                    {completedTasks} of {totalTasks} tasks completed
                                                                                </span>
                                                                                <span className="text-muted-foreground">{Math.round(progressPercent)}%</span>
                                                                            </div>
                                                                            <div className="w-full bg-muted rounded-full h-2">
                                                                                <div 
                                                                                    className="bg-primary h-2 rounded-full transition-all"
                                                                                    style={{ width: `${progressPercent}%` }}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-2 flex-shrink-0">
                                                                    <Badge 
                                                                        variant={jp.status === 'completed' || jp.status === 'approved' ? 'default' : 'outline'} 
                                                                        className="text-xs font-medium capitalize"
                                                                    >
                                                                        {jp.status.replace(/_/g, ' ')}
                                                                    </Badge>
                                                                    <Button 
                                                                        variant="ghost" 
                                                                        size="icon" 
                                                                        className="h-8 w-8" 
                                                                        onClick={() => setActiveCommentProcessId(jp.id)}
                                                                    >
                                                                        <MessageSquare className="h-4 w-4" />
                                                                    </Button>
                                                                    {/* Client Approval Actions */}
                                                                    {(jp.status === 'submitted_to_client') && (
                                                                        <div className="flex gap-2 ml-2">
                                                                            <Button 
                                                                                size="sm" 
                                                                                variant="outline" 
                                                                                className="h-8 px-3 text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200" 
                                                                                onClick={() => handleProcessAction(jp.id, 'approve')}
                                                                            >
                                                                                <CheckCircle className="h-4 w-4 mr-1.5" /> Approve
                                                                            </Button>
                                                                            <Button 
                                                                                size="sm" 
                                                                                variant="outline" 
                                                                                className="h-8 px-3 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" 
                                                                                onClick={() => setRejectingProcessId(jp.id)}
                                                                            >
                                                                                <XCircle className="h-4 w-4 mr-1.5" /> Reject
                                                                            </Button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </CardHeader>
                                                        
                                                        {/* Rejection Form */}
                                                        {rejectingProcessId === jp.id && (
                                                            <div className="p-4 bg-red-50 dark:bg-red-900/20 border-b space-y-3">
                                                                <p className="text-sm font-medium text-red-700 dark:text-red-400">Reason for Rejection</p>
                                                                <Textarea
                                                                    placeholder="Please provide feedback on what needs to be changed..."
                                                                    value={rejectionComment}
                                                                    onChange={(e) => setRejectionComment(e.target.value)}
                                                                    className="min-h-[80px] bg-white dark:bg-background"
                                                                />
                                                                <div className="flex gap-2 justify-end">
                                                                    <Button variant="ghost" size="sm" onClick={() => {
                                                                        setRejectingProcessId(null);
                                                                        setRejectionComment("");
                                                                    }}>
                                                                        Cancel
                                                                    </Button>
                                                                    <Button size="sm" variant="destructive" onClick={() => handleProcessAction(jp.id, 'reject', rejectionComment)}>
                                                                        Confirm Rejection
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {/* Tasks List */}
                                                        <CardContent className="p-4">
                                                            {processTasks.length > 0 ? (
                                                                <div className="space-y-2">
                                                                    {processTasks.map((task: any) => (
                                                                        <div 
                                                                            key={task.id}
                                                                            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer group"
                                                                            onClick={() => setSelectedTask(task)}
                                                                        >
                                                                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                                                                {task.status === 'completed' ? (
                                                                                    <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                                                                                ) : task.status === 'in_progress' ? (
                                                                                    <Circle className="h-5 w-5 text-blue-600 fill-current flex-shrink-0" />
                                                                                ) : (
                                                                                    <Circle className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                                                                                )}
                                                                                <div className="flex-1 min-w-0">
                                                                                    <p className={`text-sm font-medium ${task.status === 'completed' ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                                                                        {task.task_name}
                                                                                    </p>
                                                                                    {task.task_assignments?.[0]?.employee && (
                                                                                        <div className="flex items-center gap-1 mt-1">
                                                                                            <User className="h-3 w-3 text-muted-foreground" />
                                                                                            <span className="text-xs text-muted-foreground">
                                                                                                {task.task_assignments[0].employee.full_name}
                                                                                            </span>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                                                {task.due_date && (
                                                                                    <Badge variant="outline" className="text-xs">
                                                                                        <Calendar className="h-3 w-3 mr-1" />
                                                                                        {new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                                                    </Badge>
                                                                                )}
                                                                                <Badge variant="outline" className="text-xs capitalize">
                                                                                    {task.status.replace("_", " ")}
                                                                                </Badge>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <div className="text-center py-8">
                                                                    <Circle className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                                                                    <p className="text-sm text-muted-foreground">No tasks in this stage yet</p>
                                                                </div>
                                                            )}
                                                        </CardContent>
                                                    </Card>
                                                );
                                            })}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Project Metadata - Smaller Card */}
                        <Card className="bg-muted/50">
                            <CardContent className="pt-6">
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Created</p>
                                        <p className="text-sm font-medium text-foreground">
                                            {formatDateTime(displayJob.created_at)}
                                        </p>
                                    </div>
                                    {displayJob.updated_at && (
                                        <div>
                                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Last Updated</p>
                                            <p className="text-sm font-medium text-foreground">
                                                {formatDateTime(displayJob.updated_at)}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </DialogContent>

            {/* Nested Dialog for Comments (Process Level) */}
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

            {/* Task Details Dialog */}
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
