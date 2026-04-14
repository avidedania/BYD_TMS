'use client';

import { useEffect, useState, useCallback } from 'react';
import { File, Download, Trash2, Loader2, Paperclip, Image, Briefcase, Clock, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import {
    fetchUnifiedAttachments,
    getPublicAttachmentUrl,
    type AggregatedAttachmentItem,
    type AggregatedAttachmentSource
} from '@/lib/process-attachments';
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
import { cn } from '@/lib/utils';

interface UnifiedAttachmentListProps {
    jobId?: string;
    jobProcessId?: string;
    taskId?: string;
    refreshTrigger?: number;
    showUploadButton?: boolean; // Prop to optionally show an upload button integrated
}

function ImageThumbnail({ storagePath, fileName }: { storagePath: string; fileName: string }) {
    // Note: getPublicAttachmentUrl now returns a direct Supabase public URL
    const url = getPublicAttachmentUrl(storagePath);
    
    return (
        <div className="h-10 w-10 rounded border overflow-hidden shrink-0 bg-muted">
            <img 
                src={url} 
                alt={fileName} 
                className="h-full w-full object-cover" 
                onError={(e) => {
                    // Fallback to Icon if image fails to load
                    (e.target as any).style.display = 'none';
                    (e.target as any).nextSibling.style.display = 'flex';
                }}
            />
            <div className="hidden h-full w-full items-center justify-center">
                <Image className="h-5 w-5 text-muted-foreground" />
            </div>
        </div>
    );
}

const SourceBadge = ({ source, stageName }: { source: AggregatedAttachmentSource, stageName?: string }) => {
    switch (source) {
        case 'Job':
            return <Badge variant="outline" className="text-[10px] uppercase font-bold text-blue-600 border-blue-200 bg-blue-50">Job</Badge>;
        case 'Process':
            return <Badge variant="outline" className="text-[10px] uppercase font-bold text-purple-600 border-purple-200 bg-purple-50">Stage</Badge>;
        case 'Completion':
            return <Badge variant="outline" className="text-[10px] uppercase font-bold text-green-600 border-green-200 bg-green-50">Completion</Badge>;
        case 'Time Log':
            return <Badge variant="outline" className="text-[10px] uppercase font-bold text-amber-600 border-amber-200 bg-amber-50">Time Log</Badge>;
        default:
            return null;
    }
};

export function UnifiedAttachmentList({ jobId, jobProcessId, taskId, refreshTrigger }: UnifiedAttachmentListProps) {
    const [attachments, setAttachments] = useState<AggregatedAttachmentItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const loadAttachments = useCallback(async () => {
        if (!jobId && !jobProcessId && !taskId) return;
        setLoading(true);
        try {
            const data = await fetchUnifiedAttachments({ jobId, jobProcessId, taskId });
            setAttachments(data);
        } catch (error) {
            console.error('Error loading unified attachments:', error);
            toast.error('Failed to load attachments');
        } finally {
            setLoading(false);
        }
    }, [jobId, jobProcessId, taskId]);

    useEffect(() => {
        loadAttachments();
    }, [loadAttachments, refreshTrigger]);

    const handleDownload = async (attachment: AggregatedAttachmentItem) => {
        try {
            const url = getPublicAttachmentUrl(attachment.storage_path);
            window.open(url, '_blank');
        } catch (error) {
            console.error('Error downloading file:', error);
            toast.error('Failed to download file');
        }
    };

    const handleDelete = async (attachment: AggregatedAttachmentItem) => {
        if (attachment.source === 'Completion' || attachment.source === 'Time Log') {
            toast.error('This file is linked to a completion/time-log and cannot be deleted here.');
            return;
        }

        setDeletingId(attachment.id);
        try {
            const response = await fetch(`/api/attachments/${attachment.id}`, {
                method: 'DELETE',
            });
            const data = await response.json();

            if (data.success) {
                toast.success('File deleted');
                setAttachments(prev => prev.filter(a => a.id !== attachment.id));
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
        return (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin mb-2" />
                <p className="text-sm">Consolidating attachments...</p>
            </div>
        );
    }

    if (attachments.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 text-muted-foreground border border-dashed rounded-lg bg-muted/20">
                <Paperclip className="h-8 w-8 mb-2 opacity-30" />
                <p className="text-sm">No files found for this context</p>
            </div>
        );
    }

    return (
        <div className="grid gap-3">
            {attachments.map((att) => {
                const isImage = att.file_type?.startsWith('image/') || 
                              ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(att.file_name.split('.').pop()?.toLowerCase() || '');
                
                return (
                    <div 
                        key={att.id} 
                        className="group flex items-center justify-between p-3 bg-card border rounded-xl hover:shadow-md hover:border-primary/30 transition-all"
                    >
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                            {isImage ? (
                                <ImageThumbnail storagePath={att.storage_path} fileName={att.file_name} />
                            ) : (
                                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 border border-primary/5">
                                    <File className="h-5 w-5 text-primary" />
                                </div>
                            )}
                            
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2">
                                    <p className="text-sm font-semibold truncate text-foreground group-hover:text-primary transition-colors">
                                        {att.file_name}
                                    </p>
                                    <SourceBadge source={att.source} />
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                                    {att.file_size ? (
                                        <span>{(att.file_size / 1024 / 1024).toFixed(2)} MB</span>
                                    ) : null}
                                    {att.created_at && (
                                        <span className="flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {new Date(att.created_at).toLocaleDateString()}
                                        </span>
                                    )}
                                    {att.job_process_name && (
                                        <span className="flex items-center gap-1 font-medium text-foreground/70">
                                            <Briefcase className="h-3 w-3" />
                                            {att.job_process_name}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity ml-4">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                onClick={() => handleDownload(att)}
                                title="Download / View"
                            >
                                <Download className="h-4 w-4" />
                            </Button>

                            {(att.source === 'Job' || att.source === 'Process') && (
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                            disabled={deletingId === att.id}
                                            title="Delete"
                                        >
                                            {deletingId === att.id ? (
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
                                                Are you sure you want to delete "{att.file_name}"? This action cannot be undone.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction 
                                                onClick={() => handleDelete(att)} 
                                                className="bg-destructive hover:bg-destructive/90 text-white"
                                            >
                                                Delete Permanentally
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
