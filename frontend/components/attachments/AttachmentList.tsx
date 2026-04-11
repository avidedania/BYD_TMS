'use client';

import { useEffect, useState } from 'react';
import { File, Download, Trash2, Loader2, Paperclip, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface Attachment {
    id: string;
    file_name: string;
    file_size: number;
    file_type: string;
    storage_path: string;
    created_at: string;
    uploaded_by: string; // ID
}

interface AttachmentListProps {
    taskId?: string;
    jobId?: string;
    refreshTrigger?: number; // Prop to trigger refresh
}

function ImageThumbnail({ storagePath, fileName }: { storagePath: string; fileName: string }) {
    const [url, setUrl] = useState<string | null>(null);
    const [thumbLoading, setThumbLoading] = useState(true);

    useEffect(() => {
        const fetchUrl = async () => {
            try {
                const response = await fetch(`/api/admin/attachments/file-url?storage_path=${encodeURIComponent(storagePath)}`);
                const data = await response.json();
                if (data.success && data.url) {
                    setUrl(data.url);
                }
            } catch (error) {
                console.error('Error fetching thumbnail URL:', error);
            } finally {
                setThumbLoading(false);
            }
        };
        fetchUrl();
    }, [storagePath]);

    if (thumbLoading) {
        return <div className="h-8 w-8 rounded bg-muted animate-pulse" />;
    }

    if (!url) {
        return <Image className="h-4 w-4 text-muted-foreground" />;
    }

    return <img src={url} alt={fileName} className="h-8 w-8 rounded object-cover border" />;
}

export function AttachmentList({ taskId, jobId, refreshTrigger }: AttachmentListProps) {
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        fetchAttachments();
    }, [taskId, jobId, refreshTrigger]);

    const fetchAttachments = async () => {
        if (!taskId && !jobId) return;
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (taskId) queryParams.set('task_id', taskId);
            if (jobId) queryParams.set('job_id', jobId);

            const response = await fetch(`/api/attachments?${queryParams.toString()}`);
            const data = await response.json();

            if (data.success) {
                setAttachments(data.data);
            } else {
                console.error('Failed to fetch attachments:', data.error);
            }
        } catch (error) {
            console.error('Error fetching attachments:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async (attachment: Attachment) => {
        try {
            const supabase = createClient();
            const { data, error } = await supabase.storage
                .from('task-attachments')
                .download(attachment.storage_path);

            if (error) throw error;

            // Create download link
            const url = window.URL.createObjectURL(data);
            const a = document.createElement('a');
            a.href = url;
            a.download = attachment.file_name;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            console.error('Error downloading file:', error);
            toast.error('Failed to download file');
        }
    };

    const handleDelete = async (id: string) => {
        setDeletingId(id);
        try {
            const response = await fetch(`/api/attachments/${id}`, {
                method: 'DELETE',
            });
            const data = await response.json();

            if (data.success) {
                toast.success('File deleted');
                setAttachments(prev => prev.filter(a => a.id !== id));
            } else {
                toast.error(data.error || 'Failed to delete file');
            }
        } catch (error) {
            console.error('Error deleting file:', error);
            toast.error('An error occurred while deleting');
        } finally {
            setDeletingId(null);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
    }

    if (attachments.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 text-muted-foreground border border-dashed rounded-lg bg-muted/20">
                <Paperclip className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">No files attached yet</p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {attachments.map((attachment) => (
                <div key={attachment.id} className="flex items-center justify-between p-3 bg-card border rounded-lg hover:bg-accent/50 transition-colors group">
                    <div className="flex items-center gap-3 overflow-hidden">
                        {attachment.file_type.startsWith('image/') ? (
                            <ImageThumbnail storagePath={attachment.storage_path} fileName={attachment.file_name} />
                        ) : (
                            <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <File className="h-4 w-4 text-primary" />
                            </div>
                        )}
                        <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{attachment.file_name}</p>
                            <p className="text-xs text-muted-foreground space-x-2">
                                <span>{(attachment.file_size / 1024 / 1024).toFixed(2)} MB</span>
                                <span>•</span>
                                <span>{new Date(attachment.created_at).toLocaleDateString()}</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => handleDownload(attachment)}
                            title="Download"
                        >
                            <Download className="h-4 w-4" />
                        </Button>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    disabled={deletingId === attachment.id}
                                    title="Delete"
                                >
                                    {deletingId === attachment.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Trash2 className="h-4 w-4" />
                                    )}
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Attachment?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Are you sure you want to delete "{attachment.file_name}"? This action cannot be undone.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDelete(attachment.id)} className="bg-destructive hover:bg-destructive/90">
                                        Delete
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>

                    </div>
                </div>
            ))}
        </div>
    );
}
