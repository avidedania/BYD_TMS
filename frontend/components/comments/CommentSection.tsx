"use client";

import { useEffect, useState, useCallback } from "react";
import { CommentForm } from "./CommentForm";
import { CommentItem } from "./CommentItem";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, MessageSquare } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCommentsRealtime } from "@/hooks/use-realtime-subscription";

interface Comment {
    id: string;
    user_id: string;
    user_name: string;
    user_type: string;
    comment_text: string;
    created_at: string;
    updated_at: string;
}

interface CommentSectionProps {
    taskId?: string;
    jobId?: string;
    jobProcessId?: string;
}

export function CommentSection({ taskId, jobId, jobProcessId }: CommentSectionProps) {
    const { user } = useAuth();
    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchComments = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            if (taskId) params.append("task_id", taskId);
            if (jobId) params.append("job_id", jobId);
            if (jobProcessId) params.append("job_process_id", jobProcessId);

            const response = await fetch(`/api/comments?${params.toString()}`, {
                credentials: 'include',
            });
            const data = await response.json();

            if (data.success) {
                setComments(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching comments:", error);
        } finally {
            setLoading(false);
        }
    }, [taskId, jobId, jobProcessId]);

    useEffect(() => {
        setLoading(true);
        fetchComments();
    }, [fetchComments]);

    // Real-time subscription for comments
    const handleCommentsUpdate = useCallback(() => {
        console.log('Realtime comment update - refreshing comments for', { jobProcessId, taskId, jobId });
        fetchComments();
    }, [fetchComments, jobProcessId, taskId, jobId]);

    // Subscribe to real-time updates
    // Always call the hook (React rules), but enable only when jobProcessId is provided
    // This ensures cross-dashboard real-time updates work for process comments
    useCommentsRealtime(handleCommentsUpdate, jobProcessId, !!jobProcessId);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Comments ({comments.length})
                </CardTitle>
                <CardDescription>
                    Discuss and collaborate on this {taskId ? "task" : jobId ? "job" : "process"}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Comment Form */}
                <CommentForm
                    taskId={taskId}
                    jobId={jobId}
                    jobProcessId={jobProcessId}
                    onCommentAdded={fetchComments}
                />

                {/* Comments List */}
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : comments.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                        <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>No comments yet. Be the first to comment!</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {comments.map((comment) => (
                            <CommentItem
                                key={comment.id}
                                comment={comment}
                                currentUserId={user?.id || ""}
                                onEdit={fetchComments}
                                onDelete={fetchComments}
                            />
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
