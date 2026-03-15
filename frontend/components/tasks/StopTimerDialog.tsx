import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface StopTimerDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: (notes: string, attachment?: any) => Promise<void>;
    loading?: boolean;
    taskName?: string;
    processName?: string;
}

export function StopTimerDialog({ open, onClose, onConfirm, loading = false, taskName, processName }: StopTimerDialogProps) {
    const [notes, setNotes] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [uploading, setUploading] = useState(false);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop: useCallback((acceptedFiles: File[]) => {
            setFile(acceptedFiles[0] ?? null);
        }, []),
        maxFiles: 1,
        maxSize: 10 * 1024 * 1024,
        noClick: false,
        noKeyboard: false,
    });

    const handleSubmit = async () => {
        if (!notes.trim()) {
            setError("Please enter a note about what you worked on.");
            return;
        }
        setError("");

        let attachmentData = null;

        if (file) {
            setUploading(true);
            try {
                const supabase = createClient();
                const fileExt = file.name.split('.').pop();
                const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
                const filePath = `timer-uploads/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('task-attachments')
                    .upload(filePath, file);

                if (uploadError) {
                    throw uploadError;
                }

                attachmentData = {
                    file_name: file.name,
                    file_size: file.size,
                    file_type: file.type || 'application/octet-stream',
                    storage_path: filePath
                };
            } catch (err: any) {
                console.error("Upload error:", err);
                setError("Failed to upload file. Please try again or continue without file.");
                setUploading(false);
                return;
            }
            setUploading(false);
        }

        await onConfirm(notes, attachmentData);
        setNotes("");
        setFile(null);
    };

    return (
        <Dialog open={open} onOpenChange={(open) => !loading && !uploading && onClose()}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Stop Timer</DialogTitle>
                    <DialogDescription>
                        {taskName && <span className="block font-medium text-foreground mb-1">{taskName} {processName && `- ${processName}`}</span>}
                        Please describe what you worked on and optionally upload a file.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="notes">Notes <span className="text-destructive">*</span></Label>
                        <Textarea
                            id="notes"
                            value={notes}
                            onChange={(e) => {
                                setNotes(e.target.value);
                                if (e.target.value.trim()) setError("");
                            }}
                            placeholder="I worked on..."
                            rows={3}
                            required
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label>Attachment (Optional)</Label>
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition-colors ${isDragActive ? 'border-primary bg-primary/5' : 'hover:border-primary/50 hover:bg-muted/30'}`}
                        >
                            <input {...getInputProps()} />
                            <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                            <p className="text-sm text-muted-foreground">
                                {isDragActive ? 'Drop file here...' : 'Drag & drop or click to select'}
                            </p>
                        </div>
                        {file && <p className="text-xs text-muted-foreground">Selected: {file.name}</p>}
                    </div>

                    {error && <p className="text-sm text-destructive">{error}</p>}
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose} disabled={loading || uploading}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={loading || uploading}>
                        {(loading || uploading) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {uploading ? "Uploading..." : "Stop Timer"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
