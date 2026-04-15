'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, File, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';

interface FileUploadProps {
    jobProcessId?: string; // Standardized from taskId
    jobId?: string;
    onUploadComplete?: () => void;
}

export function FileUpload({ jobProcessId, jobId, onUploadComplete }: FileUploadProps) {
    const [uploading, setUploading] = useState(false);
    const [files, setFiles] = useState<File[]>([]);

    const onDrop = useCallback((acceptedFiles: File[]) => {
        setFiles(prev => [...prev, ...acceptedFiles]);
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        maxSize: 10 * 1024 * 1024, // 10MB
    });

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleUpload = async () => {
        if (files.length === 0) return;
        if (!jobProcessId && !jobId) {
            toast.error('No context provided for upload');
            return;
        }

        setUploading(true);
        const supabase = createClient();
        let successCount = 0;

        try {
            for (const file of files) {
                // 1. Upload to Storage
                const originalName = file.name;
                const fileName = `${Date.now()}___${originalName}`;
                const contextId = jobProcessId || jobId;
                const filePath = `${contextId}/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('attachments') // Corrected from 'task-attachments' to match API bucket
                    .upload(filePath, file);

                if (uploadError) {
                    console.error('Upload error:', uploadError);
                    toast.error(`Failed to upload ${file.name}`);
                    continue;
                }

                // 2. Save Metadata to DB via API
                const response = await fetch('/api/attachments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        job_process_id: jobProcessId || null,
                        job_id: jobId,
                        file_name: file.name,
                        file_size: file.size,
                        file_type: file.type,
                        storage_path: filePath
                    })
                });

                if (!response.ok) {
                    console.error('Metadata save error');
                    toast.error(`Failed to save metadata for ${file.name}`);
                    // Optional: Delete from storage if metadata fails
                    continue;
                }

                successCount++;
            }

            if (successCount > 0) {
                toast.success(`Successfully uploaded ${successCount} files`);
                setFiles([]);
                onUploadComplete?.();
            }
        } catch (error) {
            console.error('Upload process error:', error);
            toast.error('An unexpected error occurred during upload');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div
                {...getRootProps()}
                className={`
                    border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
                    ${isDragActive ? 'border-primary bg-primary/10 ring-2 ring-primary/20' : 'border-muted-foreground/25 hover:border-primary/50'}
                `}
            >
                <input {...getInputProps()} />
                <div className="flex flex-col items-center gap-2">
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    {isDragActive ? (
                        <p className="text-sm text-foreground font-medium">Drop the files here...</p>
                    ) : (
                        <div className="space-y-1">
                            <p className="text-sm text-foreground font-medium">Drag & drop files here, or click to select</p>
                            <p className="text-xs text-muted-foreground">Max 10MB per file</p>
                        </div>
                    )}
                </div>
            </div>

            {files.length > 0 && (
                <div className="space-y-2">
                    {files.map((file, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-muted/30 rounded-md border overflow-hidden">
                            <div className="flex items-center gap-2 overflow-hidden min-w-0 flex-1">
                                <File className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                                <span className="text-sm truncate">{file.name}</span>
                                <span className="text-xs text-muted-foreground shrink-0">
                                    ({(file.size / 1024 / 1024).toFixed(2)} MB)
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                onClick={() => removeFile(index)}
                                disabled={uploading}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setFiles([])}
                            disabled={uploading}
                        >
                            Clear
                        </Button>
                        <Button
                            onClick={handleUpload}
                            disabled={uploading}
                        >
                            {uploading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Uploading...
                                </>
                            ) : (
                                'Upload Files'
                            )}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
