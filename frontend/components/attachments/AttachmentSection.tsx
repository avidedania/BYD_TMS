"use client";

import { useState } from "react";
import { FileUpload } from "./FileUpload";
import { UnifiedAttachmentList } from "./UnifiedAttachmentList";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Paperclip } from "lucide-react";

interface AttachmentSectionProps {
    taskId?: string;
    jobId?: string;
    allowDeleteAll?: boolean;
}

export function AttachmentSection({ taskId, jobId, allowDeleteAll }: AttachmentSectionProps) {
    const [refreshTrigger, setRefreshTrigger] = useState(0);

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
                    taskId={taskId}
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
