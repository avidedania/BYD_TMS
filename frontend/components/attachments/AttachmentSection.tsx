"use client";

import { useState } from "react";
import { FileUpload } from "./FileUpload";
import { UnifiedAttachmentList } from "./UnifiedAttachmentList";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Paperclip } from "lucide-react";

interface Attachment {
    id: string;
    name: string;
    url: string;
    createdAt: string;
}

interface AttachmentSectionProps {
    taskId?: string;
    jobProcessId?: string;
    jobId?: string;
    allowDeleteAll?: boolean;
}

export function AttachmentSection({ taskId, jobProcessId, jobId, allowDeleteAll }: AttachmentSectionProps) {
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState<string>("");
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    const fetchAttachments = async () => {
        try {
            const params = new URLSearchParams();
            if (taskId) params.append("task_id", taskId);
            if (jobId) params.append("job_id", jobId);

            const response = await fetch(`/api/attachments?${params.toString()}`);
            const data = await response.json();
            setAttachments(data);
        } catch (error) {
            console.error("Failed to fetch attachments:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleUploadComplete = () => {
        setRefreshTrigger(prev => prev + 1);
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Paperclip className="h-5 w-5" />
                    Attachments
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
                    onUploadComplete={handleUploadComplete}
                />

                {/* Unified Attachments List */}
                <UnifiedAttachmentList 
                    jobId={jobId} 
                    taskId={taskId} 
                    refreshTrigger={refreshTrigger}
                    allowDeleteAll={allowDeleteAll}
                />
            </CardContent>
        </Card>
    );
}
