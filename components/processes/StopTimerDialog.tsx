"use client";

import { useState, useRef } from "react";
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
import { Loader2, Upload, X, FileText, Image, File, Clock } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

interface StopTimerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    timeEntryId: string;
    processName: string;
    elapsedTime: string;
    onSuccess: () => void;
}

interface UploadedFile {
    file: File;
    preview?: string;
}

export function StopTimerDialog({
    open,
    onOpenChange,
    timeEntryId,
    processName,
    elapsedTime,
    onSuccess,
}: StopTimerDialogProps) {
    const [notes, setNotes] = useState("");
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);
        const newFiles = selectedFiles.map(file => ({
            file,
            preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
        }));
        setFiles(prev => [...prev, ...newFiles]);
        
        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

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
            const fileExt = file.name.split('.').pop();
            const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
            const filePath = `time-entries/${timeEntryId}/${fileName}`;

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

    const handleSubmit = async () => {
        if (!notes.trim() && files.length === 0) {
            toast.error("Please add notes or upload at least one attachment");
            return;
        }

        setLoading(true);
        try {
            // Upload files first if any
            let attachmentPaths: string[] = [];
            if (files.length > 0) {
                attachmentPaths = await uploadFiles();
            }

            // Stop the timer and update with notes/attachments
            const response = await fetch(`/api/time-entries/${timeEntryId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    end_time: new Date().toISOString(),
                    notes: notes.trim() || null,
                    attachments: attachmentPaths.length > 0 ? attachmentPaths : null,
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Timer stopped and work logged successfully");
                // Reset form
                setNotes("");
                setFiles([]);
                onOpenChange(false);
                onSuccess();
                // Dispatch event for header and other components
                window.dispatchEvent(new CustomEvent('timer-stopped'));
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to stop timer");
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            // Clean up previews
            files.forEach(f => f.preview && URL.revokeObjectURL(f.preview));
            setNotes("");
            setFiles([]);
            onOpenChange(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5 text-primary" />
                        Stop Timer
                    </DialogTitle>
                    <DialogDescription>
                        Log your work for this session before stopping the timer.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    {/* Process Info */}
                    <div className="bg-muted/50 rounded-lg p-3 flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted-foreground">Process</p>
                            <p className="font-medium">{processName}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm text-muted-foreground">Time Worked</p>
                            <p className="font-mono font-bold text-primary">{elapsedTime}</p>
                        </div>
                    </div>

                    {/* Notes */}
                    <div className="space-y-2">
                        <Label>
                            Work Description
                            {files.length === 0 && <span className="text-destructive"> *</span>}
                        </Label>
                        <Textarea
                            placeholder="What did you accomplish during this session?"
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

                    {/* File Upload */}
                    <div className="space-y-2">
                        <Label>Attachments</Label>
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors"
                        >
                            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">
                                Click to upload files
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Support multiple files (images, PDFs, documents)
                            </p>
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            onChange={handleFileChange}
                            className="hidden"
                            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                        />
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
                    <Button onClick={handleSubmit} disabled={loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Stop & Save
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
