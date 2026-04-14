"use client";

import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, FileText, FileImage, FileArchive, File as FileIcon } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Attachment {
    id: string;
    file_name: string;
    file_size: number;
    file_type: string;
    storage_path: string;
    uploaded_by: string;
    created_at: string;
}

interface AttachmentItemProps {
    attachment: Attachment;
    currentUserId: string;
    onDelete: () => void;
    allowDeleteAll?: boolean;
}

export function AttachmentItem({ attachment, currentUserId, onDelete, allowDeleteAll }: AttachmentItemProps) {
    const { toast } = useToast();
    const isOwner = attachment.uploaded_by === currentUserId;

    const getFileIcon = (fileType: string) => {
        if (fileType.startsWith('image/')) return FileImage;
        if (fileType === 'application/pdf') return FileText;
        if (fileType.includes('zip') || fileType.includes('rar')) return FileArchive;
        if (fileType.includes('word') || fileType.includes('document')) return FileText;
        if (fileType.includes('excel') || fileType.includes('sheet')) return FileText;
        return FileIcon;
    };

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    };

    const handleDownload = async () => {
        try {
            const response = await fetch(`/api/attachments/${attachment.id}`);
            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to get download URL");
            }

            // Open download URL in new tab
            window.open(data.data.download_url, '_blank');
        } catch (error: any) {
            console.error("Error downloading file:", error);
            toast({
                title: "Download failed",
                description: error.message,
                variant: "destructive",
            });
        }
    };

    const handleDelete = async () => {
        if (!confirm(`Are you sure you want to delete ${attachment.file_name}?`)) {
            return;
        }

        try {
            const response = await fetch(`/api/attachments/${attachment.id}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to delete attachment");
            }

            toast({
                title: "Success",
                description: "Attachment deleted successfully",
            });

            onDelete();
        } catch (error: any) {
            console.error("Error deleting attachment:", error);
            toast({
                title: "Delete failed",
                description: error.message,
                variant: "destructive",
            });
        }
    };

    const Icon = getFileIcon(attachment.file_type);

    return (
        <div className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
            {/* File Icon */}
            <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-primary" />
                </div>
            </div>

            {/* File Info */}
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{attachment.file_name}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{formatFileSize(attachment.file_size)}</span>
                    <span>•</span>
                    <span>{formatDistanceToNow(new Date(attachment.created_at), { addSuffix: true })}</span>
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleDownload}
                    title="Download"
                >
                    <Download className="h-4 w-4" />
                </Button>
                {(isOwner || allowDeleteAll) && (
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleDelete}
                        title="Delete"
                    >
                        <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                )}
            </div>
        </div>
    );
}
