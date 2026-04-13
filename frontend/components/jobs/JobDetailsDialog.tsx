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
import { Building2, User, Calendar, Clock, FileText, Briefcase, CheckCircle, XCircle, MessageSquare, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { CommentSection } from "@/components/comments/CommentSection";
import { FileUpload } from "@/components/attachments/FileUpload";
import { UnifiedAttachmentList } from "@/components/attachments/UnifiedAttachmentList";
import { Paperclip } from "lucide-react";

interface JobDetailsDialogProps {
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

import { useAuth } from "@/contexts/AuthContext"; // Added import

export function JobDetailsDialog({ open, onClose, job }: JobDetailsDialogProps) {
    const { user } = useAuth(); // Added hook
    const [fullJob, setFullJob] = useState<any>(null);

    const [loading, setLoading] = useState(false);
    const [rejectingProcessId, setRejectingProcessId] = useState<string | null>(null);
    const [rejectionComment, setRejectionComment] = useState("");
    const [activeCommentProcessId, setActiveCommentProcessId] = useState<string | null>(null);
    const [employees, setEmployees] = useState<any[]>([]);
    const [assigningProcessId, setAssigningProcessId] = useState<string | null>(null);
    const [selectedContributorId, setSelectedContributorId] = useState<string>("");

    useEffect(() => {
        if (open && job) {
            setFullJob(job);
            fetchJobDetails();
            if (user?.role === 'admin') {
                fetchEmployees();
            }
        }
    }, [open, job, user]);

    const fetchEmployees = async () => {
        try {
            const res = await fetch('/api/employees?role=employee&status=active'); // Assuming this endpoint exists
            const data = await res.json();
            if (data.success) setEmployees(data.data);
        } catch (error) {
            console.error("Error fetching employees:", error);
        }
    };

    const handleAssignContributor = async () => {
        if (!assigningProcessId || !selectedContributorId) return;
        try {
            const res = await fetch(`/api/job-processes/${assigningProcessId}/assignments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contributor_id: selectedContributorId })
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Contributor assigned successfully");
                setAssigningProcessId(null);
                setSelectedContributorId("");
                fetchJobDetails();
            } else {
                toast.error(data.error || "Failed to assign contributor");
            }
        } catch (error) {
            console.error("Error assigning contributor:", error);
            toast.error("Failed to assign contributor");
        }
    };

    const handleRemoveAssignment = async (processId: string, contributorId: string) => {
        if (!confirm("Are you sure you want to remove this contributor?")) return;
        try {
            const res = await fetch(`/api/job-processes/${processId}/assignments?contributor_id=${contributorId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Assignment removed");
                fetchJobDetails();
            } else {
                toast.error(data.error || "Failed to remove assignment");
            }
        } catch (error) {
            console.error("Error removing assignment:", error);
            toast.error("Failed to remove assignment");
        }
    };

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
                fetchJobDetails(); // Refresh
            } else {
                toast.error(data.error || `Failed to ${action} process`);
            }
        } catch (error) {
            console.error(`Error ${action}ing process:`, error);
            toast.error(`Failed to ${action} process`);
        }
    };

    const [refreshAttachments, setRefreshAttachments] = useState(0);

    if (!job) return null;

    // Use fullJob for rendering if available, otherwise fallback to job (partial)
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
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-2xl">{displayJob.job_name}</DialogTitle>
                    <DialogDescription>
                        {displayJob.job_number && (
                            <span className="font-semibold text-foreground">Job Number: {displayJob.job_number}</span>
                        )}
                        {!displayJob.job_number && "Complete job details and information"}
                    </DialogDescription>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="space-y-6 mt-4">
                        {/* Status */}
                        <div>
                            <p className="text-sm font-medium text-muted-foreground mb-2">Status</p>
                            <Badge variant={statusColors[displayJob.status || 'active'] as any}>
                                {(displayJob.status || 'active').replace("_", " ").toUpperCase()}
                            </Badge>
                        </div>

                        <Separator />

                        {/* Description */}
                        {displayJob.description && (
                            <>
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <FileText className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">Description</p>
                                    </div>
                                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                                        {displayJob.description}
                                    </p>
                                </div>
                                <Separator />
                            </>
                        )}

                        {displayJob.cta?.trim() && (
                            <>
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">CTA</p>
                                    </div>
                                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                                        {displayJob.cta.trim()}
                                    </p>
                                </div>
                                <Separator />
                            </>
                        )}

                        {displayJob.mandates?.trim() && (
                            <>
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <ScrollText className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">Mandates</p>
                                    </div>
                                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                                        {displayJob.mandates.trim()}
                                    </p>
                                </div>
                                <Separator />
                            </>
                        )}

                        {/* Selected Processes Section */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Selected Processes</p>
                                <Badge variant="secondary" className="text-xs">
                                    {displayJob.job_processes?.length || 0} processes
                                </Badge>
                            </div>
                            {displayJob.job_processes && displayJob.job_processes.length > 0 ? (
                                <div className="grid gap-2">
                                    {displayJob.job_processes
                                        .sort((a: any, b: any) => (a.process?.sequence_number || 0) - (b.process?.sequence_number || 0))
                                        .map((jp: any) => (
                                            <div 
                                                key={jp.id} 
                                                className="flex items-center justify-between p-3 bg-muted/40 rounded-md border"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                                        {jp.process?.sequence_number || '?'}
                                                    </span>
                                                    <div>
                                                        <p className="text-sm font-medium">{jp.process?.name || 'Unknown Process'}</p>
                                                        {jp.process?.description && (
                                                            <p className="text-xs text-muted-foreground">{jp.process.description}</p>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge
                                                        variant={
                                                            jp.status === 'completed' ? 'default' :
                                                            jp.status === 'in_progress' ? 'secondary' :
                                                            'outline'
                                                        }
                                                        className="text-xs"
                                                    >
                                                        {jp.status.replace(/_/g, ' ')}
                                                    </Badge>
                                                    {jp.assignments && jp.assignments.length > 0 && (
                                                        <div className="flex flex-col items-end gap-1">
                                                            <div className="flex flex-wrap gap-1 justify-end">
                                                                {jp.assignments.slice(0, 3).map((a: any) => (
                                                                    <span key={a.id} className="text-xs bg-muted px-2 py-0.5 rounded-full">
                                                                        {a.contributor?.full_name || 'Unknown'}
                                                                    </span>
                                                                ))}
                                                                {jp.assignments.length > 3 && (
                                                                    <span className="text-xs text-muted-foreground">+{jp.assignments.length - 3} more</span>
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] text-muted-foreground">Assigned by Admin</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            ) : (
                                <div className="text-center py-6 bg-muted/30 rounded-md border border-dashed">
                                    <Briefcase className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                                    <p className="text-sm text-muted-foreground">No processes selected for this job</p>
                                    <p className="text-xs text-muted-foreground mt-1">Edit the job to add processes</p>
                                </div>
                            )}
                        </div>
                        <Separator />

                        {/* Attachments Section */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <Paperclip className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Attachments</p>
                            </div>
                            <div className="space-y-4">
                                <UnifiedAttachmentList jobId={displayJob.id} refreshTrigger={refreshAttachments} />
                                <FileUpload
                                    jobId={displayJob.id}
                                    onUploadComplete={() => setRefreshAttachments(prev => prev + 1)}
                                />
                            </div>
                        </div>
                        <Separator />

                        {/* Job Comments Section */}
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Comments</p>
                            </div>
                            <CommentSection jobId={displayJob.id} />
                        </div>
                        <Separator />

                        {/* Contributor Assignments - Detailed view with assignments */}
                        {displayJob.job_processes && displayJob.job_processes.length > 0 && displayJob.job_processes.some((jp: any) => jp.assignments && jp.assignments.length > 0) && (
                            <>
                                <div>
                                    <div className="flex items-center gap-2 mb-4">
                                        <User className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">Contributor Assignments & Progress</p>
                                    </div>
                                    <div className="space-y-4">
                                        {displayJob.job_processes
                                            .sort((a: any, b: any) => (a.process?.sequence_number || 0) - (b.process?.sequence_number || 0))
                                            .map((jp: any) => {
                                                const assignments = jp.assignments || [];
                                                return (
                                                    <div key={jp.id} className="border rounded-md overflow-hidden">
                                                        <div className="bg-muted/40 p-3 flex justify-between items-center border-b">
                                                            <div className="flex items-center gap-2">
                                                                <h4 className="font-medium text-sm">{jp.process?.name || 'Unknown Process'}</h4>
                                                                {jp.description && (
                                                                    <span className="text-xs text-muted-foreground hidden sm:inline-block">- {jp.description}</span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setActiveCommentProcessId(jp.id)}>
                                                                    <MessageSquare className="h-3.5 w-3.5" />
                                                                </Button>
                                                                <Badge variant={jp.status === 'completed' ? 'default' : 'outline'} className="text-xs">
                                                                    {jp.status.toUpperCase().replace(/_/g, ' ')}
                                                                </Badge>

                                                                {(jp.status === 'submitted_to_admin' || jp.status === 'submitted_to_client') && user?.role === 'admin' && (
                                                                    <div className="flex gap-2 ml-2">
                                                                        <Button size="sm" variant="outline" className="h-6 px-2 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => handleProcessAction(jp.id, 'approve')}>
                                                                            <CheckCircle className="h-3 w-3 mr-1" /> Approve
                                                                        </Button>
                                                                        <Button size="sm" variant="outline" className="h-6 px-2 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => setRejectingProcessId(jp.id)}>
                                                                            <XCircle className="h-3 w-3 mr-1" /> Reject
                                                                        </Button>
                                                                    </div>
                                                                )}

                                                                {user?.role === 'admin' && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="h-6 px-2 text-xs"
                                                                        onClick={() => setAssigningProcessId(assigningProcessId === jp.id ? null : jp.id)}
                                                                    >
                                                                        + Assign
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Rejection Comment Input */}
                                                        {rejectingProcessId === jp.id && (
                                                            <div className="p-3 bg-red-50 border-b space-y-2">
                                                                <Textarea
                                                                    placeholder="Reason for rejection..."
                                                                    value={rejectionComment}
                                                                    onChange={(e) => setRejectionComment(e.target.value)}
                                                                    className="min-h-[60px] bg-white"
                                                                />
                                                                <div className="flex gap-2 justify-end">
                                                                    <Button variant="ghost" size="sm" onClick={() => setRejectingProcessId(null)}>Cancel</Button>
                                                                    <Button size="sm" variant="destructive" onClick={() => handleProcessAction(jp.id, 'reject', rejectionComment)}>Confirm Reject</Button>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Assignment Input */}
                                                        {assigningProcessId === jp.id && (
                                                            <div className="p-3 bg-muted/20 border-b flex gap-2 items-center">
                                                                <select
                                                                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                                                    value={selectedContributorId}
                                                                    onChange={(e) => setSelectedContributorId(e.target.value)}
                                                                >
                                                                    <option value="">Select Contributor...</option>
                                                                    {employees.map(emp => (
                                                                        <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                                                                    ))}
                                                                </select>
                                                                <Button size="sm" onClick={handleAssignContributor}>Assign</Button>
                                                                <Button size="sm" variant="ghost" onClick={() => setAssigningProcessId(null)}>Cancel</Button>
                                                            </div>
                                                        )}

                                                        {/* Assignments List */}
                                                        <div className="p-3 space-y-2 bg-card">
                                                            {assignments.length > 0 ? (
                                                                assignments.map((assignment: any) => (
                                                                    <div key={assignment.id} className="flex justify-between items-center p-2 rounded-md border bg-background hover:bg-muted/50 transition-colors">
                                                                        <div className="flex flex-col">
                                                                            <span className="text-sm font-medium flex items-center gap-2">
                                                                                <User className="h-3 w-3 text-muted-foreground" />
                                                                                {assignment.contributor?.full_name || 'Unknown'}
                                                                            </span>
                                                                            <span className="text-[10px] text-muted-foreground">
                                                                                Assigned by {assignment.assigned_by_name || 'Admin'}
                                                                            </span>
                                                                            <div className="flex items-center gap-2 mt-1">
                                                                                <div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
                                                                                    <div
                                                                                        className="h-full bg-primary"
                                                                                        style={{ width: `${assignment.progress}%` }}
                                                                                    />
                                                                                </div>
                                                                                <span className="text-xs text-muted-foreground">{assignment.progress}%</span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <Badge variant="outline" className="text-xs font-normal">
                                                                                {assignment.status.replace("_", " ")}
                                                                            </Badge>
                                                                            {user?.role === 'admin' && (
                                                                                <Button
                                                                                    variant="ghost"
                                                                                    size="icon"
                                                                                    className="h-6 w-6 text-destructive hover:text-destructive/90"
                                                                                    onClick={() => handleRemoveAssignment(jp.id, assignment.contributor_id)}
                                                                                >
                                                                                    <XCircle className="h-3 w-3" />
                                                                                </Button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ))
                                                            ) : (
                                                                <p className="text-xs text-muted-foreground italic text-center py-2">No contributors assigned</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </div>
                                <Separator />
                            </>
                        )}

                        {/* Client Information */}
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Client</p>
                            </div>
                            <p className="text-sm font-semibold">
                                {displayJob.client?.company_name || "Unknown Client"}
                            </p>
                            {displayJob.client?.contact_person && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    Contact: {displayJob.client.contact_person}
                                </p>
                            )}
                        </div>

                        <Separator />

                        {/* Timeline */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Start Date</p>
                                </div>
                                <p className="text-sm">{formatDate(displayJob.start_date)}</p>
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">End Date</p>
                                </div>
                                <p className="text-sm">{formatDate(displayJob.end_date)}</p>
                            </div>
                        </div>

                        <Separator />

                        {/* Job Details: Brand, Medium, Size, Quantity, Priority */}
                        <div>
                            <p className="text-sm font-medium mb-4">Job Details</p>
                            <div className="grid grid-cols-2 gap-4">
                                {displayJob.brand && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">Brand</p>
                                        <p className="text-sm font-semibold">{displayJob.brand}</p>
                                    </div>
                                )}
                                {displayJob.medium && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">Medium</p>
                                        <p className="text-sm font-semibold">{displayJob.medium}</p>
                                    </div>
                                )}
                                {displayJob.size && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">Size</p>
                                        <p className="text-sm font-semibold">{displayJob.size}</p>
                                    </div>
                                )}
                                {displayJob.quantity && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">Quantity</p>
                                        <p className="text-sm font-semibold">{displayJob.quantity.toLocaleString()}</p>
                                    </div>
                                )}
                                {displayJob.priority && (
                                    <div>
                                        <p className="text-xs text-muted-foreground">Priority</p>
                                        <Badge variant={
                                            displayJob.priority === 'high' ? 'destructive' :
                                                displayJob.priority === 'low' ? 'secondary' :
                                                    'default'
                                        }>
                                            {displayJob.priority.charAt(0).toUpperCase() + displayJob.priority.slice(1)}
                                        </Badge>
                                    </div>
                                )}
                            </div>
                        </div>

                        <Separator />

                        {/* Created By */}
                        {displayJob.created_by_admin && (
                            <>
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <User className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">Created By</p>
                                    </div>
                                    <p className="text-sm">{displayJob.created_by_admin.full_name}</p>
                                </div>
                                <Separator />
                            </>
                        )}

                        {/* Timestamps */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Created</p>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {formatDateTime(displayJob.created_at)}
                                </p>
                            </div>
                            {displayJob.updated_at && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm font-medium">Last Updated</p>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {formatDateTime(displayJob.updated_at)}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Job Number / Job ID */}
                        <Separator />
                        <div>
                            {displayJob.job_number ? (
                                <>
                                    <p className="text-sm font-medium text-muted-foreground mb-2">Job Number</p>
                                    <p className="text-sm font-semibold font-mono">{displayJob.job_number}</p>
                                </>
                            ) : (
                                <>
                                    <p className="text-sm font-medium text-muted-foreground mb-2">Job ID</p>
                                    <p className="text-xs font-mono text-muted-foreground">{displayJob.id}</p>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </DialogContent>

            {/* Nested Dialog for Comments */}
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
        </Dialog>
    );
}
