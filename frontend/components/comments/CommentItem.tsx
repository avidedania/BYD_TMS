"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Pencil, Trash2, X, Check } from "lucide-react";

interface Comment {
    id: string;
    user_id: string;
    user_name: string;
    user_type: string;
    comment_text: string;
    created_at: string;
    updated_at: string;
}

interface CommentItemProps {
    comment: Comment;
    currentUserId: string;
    onEdit: () => void;
    onDelete: () => void;
}

export function CommentItem({ comment, currentUserId, onEdit, onDelete }: CommentItemProps) {
    const { toast } = useToast();
    const { user } = useAuth();
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(comment.comment_text);
    const [loading, setLoading] = useState(false);

    const isOwner = comment.user_id === currentUserId;

    const handleSaveEdit = async () => {
        if (!editText.trim()) {
            toast({
                title: "Error",
                description: "Comment cannot be empty",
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

            const response = await fetch(`/api/comments/${comment.id}`, {
                method: "PUT",
                headers,
                credentials: 'include',
                body: JSON.stringify({ comment_text: editText }),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to update comment");
            }

            toast({
                title: "Success",
                description: "Comment updated successfully",
            });

            setIsEditing(false);
            onEdit();
        } catch (error: any) {
            console.error("Error updating comment:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to update comment",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this comment?")) {
            return;
        }

        setLoading(true);

        try {
            const headers: HeadersInit = {};
            
            // Add user ID header for custom auth
            if (user?.id) {
                headers['x-user-id'] = user.id;
            }

            const response = await fetch(`/api/comments/${comment.id}`, {
                method: "DELETE",
                headers,
                credentials: 'include',
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to delete comment");
            }

            toast({
                title: "Success",
                description: "Comment deleted successfully",
            });

            onDelete();
        } catch (error: any) {
            console.error("Error deleting comment:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to delete comment",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
    };

    const getBadgeVariant = (userType: string) => {
        switch (userType) {
            case "admin":
                return "default";
            case "employee":
                return "secondary";
            case "client":
                return "outline";
            default:
                return "secondary";
        }
    };

    const commentDate = new Date(comment.created_at);
    const formattedDate = commentDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: commentDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
    const formattedTime = commentDate.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true
    });

    return (
        <div className="flex gap-3 group">
            <Avatar className="h-10 w-10 border-2 border-background shadow-sm flex-shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                    {getInitials(comment.user_name)}
                </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
                {/* Header */}
                <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm text-foreground">
                        {comment.user_name}
                    </span>
                    <Badge variant={getBadgeVariant(comment.user_type)} className="text-xs">
                        {comment.user_type}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                        {formattedDate} at {formattedTime.toLowerCase()}
                    </span>
                    {comment.created_at !== comment.updated_at && (
                        <span className="text-xs text-muted-foreground italic">(edited)</span>
                    )}
                </div>

                {/* Comment Text */}
                {isEditing ? (
                    <div className="space-y-2">
                        <Textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            disabled={loading}
                            className="min-h-[80px] resize-none"
                        />
                        <div className="flex gap-2">
                            <Button
                                size="sm"
                                onClick={handleSaveEdit}
                                disabled={loading}
                            >
                                <Check className="h-4 w-4 mr-1" />
                                Save
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setIsEditing(false);
                                    setEditText(comment.comment_text);
                                }}
                                disabled={loading}
                            >
                                <X className="h-4 w-4 mr-1" />
                                Cancel
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="bg-muted/50 rounded-lg px-4 py-2.5 border border-border/50">
                        <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                            {comment.comment_text}
                        </p>
                    </div>
                )}

                {/* Actions */}
                {isOwner && !isEditing && (
                    <div className="flex gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setIsEditing(true)}
                            disabled={loading}
                            className="h-7 text-xs"
                        >
                            <Pencil className="h-3 w-3 mr-1" />
                            Edit
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleDelete}
                            disabled={loading}
                            className="h-7 text-xs text-destructive hover:text-destructive"
                        >
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
