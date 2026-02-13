"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, MessageSquare } from "lucide-react";

interface CommentFormProps {
    taskId?: string;
    jobId?: string;
    jobProcessId?: string;
    onCommentAdded: () => void;
}

export function CommentForm({ taskId, jobId, jobProcessId, onCommentAdded }: CommentFormProps) {
    const { toast } = useToast();
    const { user } = useAuth();
    const [comment, setComment] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!comment.trim()) {
            toast({
                title: "Error",
                description: "Please enter a comment",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);

        try {
            const headers: HeadersInit = { 
                "Content-Type": "application/json",
            };
            
            // Add user ID header for custom auth
            if (user?.id) {
                headers['x-user-id'] = user.id;
            }

            const response = await fetch("/api/comments", {
                method: "POST",
                headers,
                credentials: 'include',
                body: JSON.stringify({
                    task_id: taskId,
                    job_id: jobId,
                    job_process_id: jobProcessId,
                    comment_text: comment,
                }),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to add comment");
            }

            toast({
                title: "Success",
                description: "Comment added successfully",
            });

            setComment("");
            onCommentAdded();
        } catch (error: any) {
            console.error("Error adding comment:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to add comment",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const getUserInitials = () => {
        if (!user) return 'U';
        const name = user.full_name || user.email || 'U';
        return name
            .split(' ')
            .map((n: string) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-3">
                <Avatar className="h-10 w-10 border-2 border-background shadow-sm flex-shrink-0">
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                        {getUserInitials()}
                    </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-2">
                    <Textarea
                        placeholder="Comment on this..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        disabled={loading}
                        className="min-h-[80px] resize-none"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                e.preventDefault();
                                handleSubmit(e as any);
                            }
                        }}
                    />
                    <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                            Press Ctrl+Enter to send
                        </p>
                        <Button 
                            type="submit" 
                            disabled={loading || !comment.trim()}
                            size="sm"
                            className="gap-2"
                        >
                            {loading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <MessageSquare className="h-4 w-4" />
                            )}
                            Send Comment
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
