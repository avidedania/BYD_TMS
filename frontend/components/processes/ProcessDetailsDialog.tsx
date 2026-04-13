
"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Loader2, Calendar, Building2, Briefcase, FileText, CheckCircle, Clock } from "lucide-react";
import { useState, useEffect } from "react";
import { AssignmentProgressSlider } from "@/components/jobs/AssignmentProgressSlider";
import { CommentSection } from "@/components/comments/CommentSection";
import { FileUpload } from "@/components/attachments/FileUpload";
import { UnifiedAttachmentList } from "@/components/attachments/UnifiedAttachmentList";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface ProcessDetailsDialogProps {
    open: boolean;
    onClose: () => void;
    process: any; // JobProcess with assignment details
    onUpdate?: () => void;
}

export function ProcessDetailsDialog({ open, onClose, process, onUpdate }: ProcessDetailsDialogProps) {
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [localProcess, setLocalProcess] = useState<any>(null);
    const [refreshAttachments, setRefreshAttachments] = useState(0);

    useEffect(() => {
        if (open && process) {
            setLocalProcess(process);
            // Optionally fetch fresh details if needed, but process prop might be enough
        }
    }, [open, process]);

    const handleProgressUpdate = async (newProgress: number) => {
        // Optimistic update
        setLocalProcess((prev: any) => {
            const updatedassignments = prev.assignments.map((a: any) =>
                a.contributor_id === user?.id ? { ...a, progress: newProgress } : a
            );
            return { ...prev, assignments: updatedassignments };
        });

        // The slider component handles the API call itself via its own onUpdate/internal logic? 
        // No, the slider component expects `onUpdate` to just notify parent, OR it does the fetch itself.
        // Looking at AssignmentProgressSlider implementation: 
        // It DOES call `/api/job-processes/${assignmentId}/progress`.
        // So we just need to refresh the data here or rely on the optimistic update.
        if (onUpdate) onUpdate();
    };


    const handleStatusChange = async (newStatus: string) => {
        if (!process) return;
        setLoading(true);
        try {
            // We are updating the ASSIGNMENT status, or the PROCESS status?
            // Contributors update their ASSIGNMENT status (e.g. valid statuses: in_progress, completed).
            // However, the system might auto-update process status if all assignments are done.
            // For now, let's assume this updates the assignment status.
            // But wait, the API `PATCH /api/job-processes/[id]/progress` only updates progress?
            // We might need an endpoint to update assignment Status.
            // Let's use the same `progress` endpoint if it supports status, or creating a new one?
            // Checking `route.ts` not visible, but usually we need a way to mark "Completed".
            // Let's assume hitting 100% progress marks it as completed?
            // Or we add a specific "Mark Complete" button.

            const assignment = localProcess.assignments?.find((a: any) => a.contributor_id === user?.id);

            // If we want to strictly update status, we might need to modify the progress endpoint or create a new one.
            // For now, let's just use the progress slider. If they set it to 100%, we can ask "Mark as Completed?"
            // Actually, let's keep it simple. Status is separate.

            // Let's call the same progress endpoint but maybe it accepts status?
            // If not, I'll update the API later or just stick to progress for now.
            // But the user wants "Process" workflow.
            // Let's assume progress is enough for now.

            toast.info("Status update not fully implemented yet, please use progress slider.");

        } catch (error) {
            console.error(error);
            toast.error("Failed to update status");
        } finally {
            setLoading(false);
        }
    };

    if (!localProcess) return null;

    const myAssignment = localProcess.assignments?.find((a: any) => a.contributor_id === user?.id);
    const progress = myAssignment?.progress || 0;

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex justify-between items-center">
                        <span>{localProcess.process?.name || "Process Details"}</span>
                        <Badge variant={localProcess.status === 'completed' ? 'default' : 'outline'}>
                            {localProcess.status ? localProcess.status.toUpperCase().replace(/_/g, ' ') : 'UNKNOWN'}
                        </Badge>
                    </DialogTitle>
                    <DialogDescription>
                        Job: {localProcess.job?.job_name} ({localProcess.job?.job_number})
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-4">
                    {/* Description */}
                    {localProcess.description && (
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Description</p>
                            </div>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap bg-muted/50 p-3 rounded-md">
                                {localProcess.description}
                            </p>
                            <Separator className="mt-4" />
                        </div>
                    )}

                    {/* My Progress */}
                    {myAssignment && (
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <CheckCircle className="h-4 w-4 text-primary" />
                                <p className="text-sm font-medium">My Progress</p>
                            </div>
                            <div className="bg-card border rounded-lg p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium">Current Status</p>
                                    <Badge variant="secondary">{myAssignment.status.replace(/_/g, ' ')}</Badge>
                                </div>
                                <div className="w-full sm:w-1/2">
                                    <AssignmentProgressSlider
                                        assignmentId={localProcess.id}
                                        initialProgress={progress}
                                        onUpdate={handleProgressUpdate}
                                    />
                                </div>
                            </div>
                            <Separator className="mt-6" />
                        </div>
                    )}

                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Start Date</p>
                            </div>
                            <p className="text-sm">{localProcess.start_date ? new Date(localProcess.start_date).toLocaleDateString() : "Not set"}</p>
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Due Date</p>
                            </div>
                            <p className="text-sm">{localProcess.due_date ? new Date(localProcess.due_date).toLocaleDateString() : "Not set"}</p>
                        </div>
                    </div>
                    <Separator />

                    {/* Client & Job Info */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Client</p>
                            </div>
                            <p className="text-sm">{localProcess.job?.client?.company_name}</p>
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Job</p>
                            </div>
                            <p className="text-sm">{localProcess.job?.job_name}</p>
                        </div>
                    </div>
                    <Separator />

                    {/* Comments */}
                    <div>
                        <CommentSection jobProcessId={localProcess.id} />
                    </div>
                    <Separator />

                    {/* Attachments */}
                    <div>
                        <div className="flex items-center gap-2 mb-4">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            <p className="text-sm font-medium">Attachments</p>
                        </div>
                        <UnifiedAttachmentList jobProcessId={localProcess.id} refreshTrigger={refreshAttachments} />
                        <FileUpload
                            jobId={localProcess.job?.id}
                            jobProcessId={localProcess.id}
                            onUploadComplete={() => setRefreshAttachments(prev => prev + 1)}
                        />
                    </div>

                </div>
            </DialogContent>
        </Dialog>
    );
}
