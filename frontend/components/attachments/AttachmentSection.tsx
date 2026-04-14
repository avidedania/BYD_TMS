"use client";

import { useEffect, useState } from "react";
import { FileUpload } from "./FileUpload";
import { AttachmentItem } from "./AttachmentItem";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Paperclip } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface Attachment {
    id: string;
    file_name: string;
    file_size: number;
    file_type: string;
    storage_path: string;
    uploaded_by: string;
    created_at: string;
}

interface AttachmentSectionProps {
    taskId?: string;
    jobProcessId?: string;
    jobId?: string;
}

export function AttachmentSection({ taskId, jobProcessId, jobId }: AttachmentSectionProps) {
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState<string>("");

    const fetchAttachments = async () => {
        try {
            const params = new URLSearchParams();
            if (taskId) params.append("task_id", taskId);
            if (jobId) params.append("job_id", jobId);

            const response = await fetch(`/api/attachments?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                setAttachments(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching attachments:", error);
        } finally {
            setLoading(false);
        }
    };

    const getCurrentUser = async () => {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            setCurrentUserId(user.id);
        }
    };

    useEffect(() => {
        getCurrentUser();
        fetchAttachments();
    }, [taskId, jobId]);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Paperclip className="h-5 w-5" />
                    Attachments ({attachments.length})
                </CardTitle>
                <CardDescription>
                    Upload and manage files for this {taskId ? "task" : "job"}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* File Upload */}
                <FileUpload
                    jobProcessId={jobProcessId || taskId}
                    jobId={jobId}
                    onUploadComplete={fetchAttachments}
                />

                {/* Attachments List */}
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : attachments.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                        <Paperclip className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>No attachments yet. Upload your first file!</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {attachments.map((attachment) => (
                            <AttachmentItem
                                key={attachment.id}
                                attachment={attachment}
                                currentUserId={currentUserId}
                                onDelete={fetchAttachments}
                            />
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
