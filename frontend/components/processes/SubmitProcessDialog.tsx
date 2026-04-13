"use client";

import { useState, useEffect, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
    Loader2, 
    Upload, 
    X, 
    FileText, 
    Image, 
    File, 
    CheckCircle2,
    Clock,
    Calendar
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    notes?: string;
}

interface SubmitProcessDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    processId: string;
    processName: string;
    jobName: string;
    clientName: string;
    assignmentId: string;
    onSuccess: () => void;
}

interface UploadedFile {
    file: File;
    preview?: string;
}

export function SubmitProcessDialog({
    open,
    onOpenChange,
    processId,
    processName,
    jobName,
    clientName,
    assignmentId,
    onSuccess,
}: SubmitProcessDialogProps) {
    const [notes, setNotes] = useState("");
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [loading, setLoading] = useState(false);
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [loadingEntries, setLoadingEntries] = useState(false);

    useEffect(() => {
        if (open && assignmentId) {
            fetchTimeEntries();
        }
    }, [open, assignmentId]);

    const fetchTimeEntries = async () => {
        setLoadingEntries(true);
        try {
            const response = await fetch(`/api/time-entries?job_process_id=${processId}`);
            const data = await response.json();
            if (data.success) {
                // Filter completed entries only
                const completed = (data.data || []).filter((e: any) => e.end_time);
                setTimeEntries(completed);
            }
        } catch (error) {
            console.error('Error fetching time entries:', error);
        } finally {
            setLoadingEntries(false);
        }
    };

    const calculateTotalTime = () => {
        let totalMinutes = 0;
        timeEntries.forEach(entry => {
            if (entry.start_time && entry.end_time) {
                const start = new Date(entry.start_time);
                const end = new Date(entry.end_time);
                const diffMs = end.getTime() - start.getTime();
                totalMinutes += Math.floor(diffMs / (1000 * 60));
            }
        });
        
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return { hours, minutes, totalMinutes };
    };

    const addFiles = useCallback((selectedFiles: File[]) => {
        const newFiles = selectedFiles.map(file => ({
            file,
            preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
        }));
        setFiles(prev => [...prev, ...newFiles]);
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop: addFiles,
        multiple: true,
        maxSize: 10 * 1024 * 1024,
        accept: { 'image/*': [], 'application/pdf': ['.pdf'], 'application/msword': ['.doc'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'application/vnd.ms-excel': ['.xls'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'text/plain': ['.txt'], 'application/zip': ['.zip'], 'application/x-rar-compressed': ['.rar'] },
        noClick: false,
        noKeyboard: false,
    });

    const removeFile = (index: number) => {
        setFiles(prev => {
            const newFiles = [...prev];
            if (newFiles[index].preview) {
                URL.revokeObjectURL(newFiles[index].preview!);
            }
            newFiles.splice(index, 1);
            return newFiles;
        });
    };

    const getFileIcon = (file: File) => {
        if (file.type.startsWith('image/')) return <Image className="h-4 w-4" />;
        if (file.type.includes('pdf')) return <FileText className="h-4 w-4" />;
        return <File className="h-4 w-4" />;
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const uploadFiles = async () => {
        if (files.length === 0) return [];
        
        const supabase = createClient();
        const uploadedPaths: string[] = [];

        for (const { file } of files) {
            const originalName = file.name;
            const fileName = `${Date.now()}___${originalName}`;
            const filePath = `process-submissions/${assignmentId}/${fileName}`;

            const { error } = await supabase.storage
                .from('attachments')
                .upload(filePath, file);

            if (error) {
                console.error('Error uploading file:', error);
                // If bucket doesn't exist, warn but continue without attachments
                if (error.message?.includes('Bucket not found') || error.message?.includes('bucket')) {
                    toast.error("File storage is not configured. Saving without attachments.");
                    return []; // Return empty array, will save notes only
                }
                throw new Error(`Failed to upload ${file.name}`);
            }

            uploadedPaths.push(filePath);
        }

        return uploadedPaths;
    };

    /**
     * Auto-stop any running or paused timers for this process before submission.
     * - Running timers (no end_time, no paused_at): stop with end_time = now
     * - Paused timers (no end_time, has paused_at): finalize with end_time = now, use accumulated time
     */
    const stopActiveTimers = async (): Promise<void> => {
        try {
            // Fetch ALL time entries (including active ones without end_time)
            const res = await fetch(`/api/time-entries?job_process_id=${processId}`);
            const data = await res.json();
            if (!data.success || !data.data) return;

            const allEntries: any[] = data.data;
            // Find all entries that haven't been stopped yet
            const unstoppedEntries = allEntries.filter((e: any) => !e.end_time);

            if (unstoppedEntries.length === 0) return;

            const now = new Date().toISOString();

            // Stop each active/paused timer and save time
            await Promise.all(
                unstoppedEntries.map((entry: any) =>
                    fetch(`/api/time-entries/${entry.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ end_time: now }),
                    })
                )
            );

            // Dispatch event so the active timer bar updates
            window.dispatchEvent(new CustomEvent('timer-stopped'));

            if (unstoppedEntries.length > 0) {
                toast.info(`${unstoppedEntries.length} active timer(s) stopped and saved automatically.`);
            }

            // Refetch time entries so the total time is accurate
            await fetchTimeEntries();
        } catch (error) {
            console.error('Error auto-stopping timers:', error);
            // Non-blocking — don't prevent submission if this fails
        }
    };

    const handleSubmit = async () => {
        if (!notes.trim() && files.length === 0) {
            toast.error("Please add completion notes or upload at least one attachment");
            return;
        }

        if (!assignmentId) {
            toast.error("Assignment ID is missing. Please refresh and try again.");
            console.error("Missing assignmentId in SubmitProcessDialog");
            return;
        }

        setLoading(true);
        try {
            // ✅ Step 1: Auto-stop any running/paused timers before submitting
            await stopActiveTimers();

            // Step 2: Upload files if any
            let attachmentPaths: string[] = [];
            if (files.length > 0) {
                attachmentPaths = await uploadFiles();
            }

            const { totalMinutes } = calculateTotalTime();

            // Step 3: Mark assignment as completed
            const response = await fetch(`/api/job-process-assignments/${assignmentId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: 'completed',
                    progress: 100,
                    completion_notes: notes.trim() || null,
                    completion_attachments: attachmentPaths.length > 0 ? attachmentPaths : null,
                    completed_at: new Date().toISOString(),
                    total_time_minutes: totalMinutes,
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Process marked as completed!");
                // Alert other components (like the Marquee) to refresh
                window.dispatchEvent(new CustomEvent('assignment-updated'));
                setNotes("");
                setFiles([]);
                onOpenChange(false);
                onSuccess();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to submit process");
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            files.forEach(f => f.preview && URL.revokeObjectURL(f.preview));
            setNotes("");
            setFiles([]);
            onOpenChange(false);
        }
    };

    const { hours, minutes } = calculateTotalTime();

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-green-500" />
                        Submit Process as Completed
                    </DialogTitle>
                    <DialogDescription>
                        Mark this process as complete and submit your final work.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    {/* Process Info */}
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-muted-foreground">Process</p>
                                <p className="font-semibold">{processName}</p>
                            </div>
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                Completing
                            </Badge>
                        </div>
                        <Separator />
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-muted-foreground">Job</p>
                                <p className="font-medium">{jobName}</p>
                            </div>
                            <div>
                                <p className="text-muted-foreground">Client</p>
                                <p className="font-medium">{clientName}</p>
                            </div>
                        </div>
                    </div>

                    {/* Time Summary */}
                    <div className="bg-primary/5 rounded-lg p-4 border border-primary/20">
                        <div className="flex items-center gap-2 mb-3">
                            <Clock className="h-5 w-5 text-primary" />
                            <h4 className="font-semibold">Total Time Worked</h4>
                        </div>
                        {loadingEntries ? (
                            <div className="flex items-center justify-center py-4">
                                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                            </div>
                        ) : (
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-3xl font-bold text-primary">
                                        {hours}h {minutes}m
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        across {timeEntries.length} session{timeEntries.length !== 1 ? 's' : ''}
                                    </p>
                                </div>
                                <div className="text-right text-sm text-muted-foreground">
                                    <div className="flex items-center gap-1">
                                        <Calendar className="h-4 w-4" />
                                        {timeEntries.length > 0 && (
                                            <span>
                                                {new Date(timeEntries[timeEntries.length - 1].start_time).toLocaleDateString()} - {new Date(timeEntries[0].end_time).toLocaleDateString()}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Completion Notes */}
                    <div className="space-y-2">
                        <Label>
                            Completion Summary
                            {files.length === 0 && <span className="text-destructive"> *</span>}
                        </Label>
                        <Textarea
                            placeholder="Describe the final deliverables and any important notes about the completed work..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={4}
                        />
                        <p className="text-xs text-muted-foreground">
                            {files.length > 0 
                                ? "Notes are optional when attachments are provided"
                                : "Required if no attachments are uploaded"}
                        </p>
                    </div>

                    {/* File Upload - drag & drop */}
                    <div className="space-y-2">
                        <Label>Final Deliverables / Attachments</Label>
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${isDragActive ? 'border-primary bg-primary/5' : 'hover:border-primary/50 hover:bg-muted/30'}`}
                        >
                            <input {...getInputProps()} />
                            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">
                                {isDragActive ? 'Drop the files here...' : 'Drag & drop files here, or click to select'}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Support multiple files (images, PDFs, documents, zip). Max 10MB per file.
                            </p>
                        </div>
                    </div>

                    {/* File Preview */}
                    {files.length > 0 && (
                        <div className="space-y-2">
                            <Label>Selected Files ({files.length})</Label>
                            <div className="space-y-2 max-h-[150px] overflow-y-auto">
                                {files.map((f, index) => (
                                    <div
                                        key={index}
                                        className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg"
                                    >
                                        {f.preview ? (
                                            <img
                                                src={f.preview}
                                                alt={f.file.name}
                                                className="h-10 w-10 rounded object-cover"
                                            />
                                        ) : (
                                            <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                                                {getFileIcon(f.file)}
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium truncate">{f.file.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatFileSize(f.file.size)}
                                            </p>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeFile(index);
                                            }}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter className="gap-2">
                    <Button variant="outline" onClick={handleClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={loading} className="bg-green-600 hover:bg-green-700">
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Complete Process
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
