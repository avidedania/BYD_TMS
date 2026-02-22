"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { Bell, MessageSquare, Paperclip, CheckSquare, Briefcase } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    link?: string;
    read: boolean;
    created_at: string;
}

interface NotificationItemProps {
    notification: Notification;
    onRead: () => void;
}

export function NotificationItem({ notification, onRead }: NotificationItemProps) {
    const router = useRouter();
    const { toast } = useToast();

    const getIcon = (type: string) => {
        switch (type) {
            case 'comment':
                return MessageSquare;
            case 'attachment':
                return Paperclip;
            case 'task_assigned':
            case 'task_updated':
                return CheckSquare;
            case 'job_updated':
                return Briefcase;
            default:
                return Bell;
        }
    };

    const getIconColor = (type: string) => {
        switch (type) {
            case 'comment':
                return 'text-blue-500';
            case 'attachment':
                return 'text-green-500';
            case 'task_assigned':
                return 'text-purple-500';
            case 'task_updated':
                return 'text-orange-500';
            case 'job_updated':
                return 'text-pink-500';
            default:
                return 'text-gray-500';
        }
    };

    const handleClick = async () => {
        // Mark as read
        if (!notification.read) {
            try {
                const response = await fetch(`/api/notifications/${notification.id}/read`, {
                    method: "PUT",
                    credentials: "include",
                });

                if (response.ok) {
                    onRead();
                }
            } catch (error) {
                console.error("Error marking notification as read:", error);
            }
        }

        // Navigate to link
        if (notification.link) {
            router.push(notification.link);
        }
    };

    const Icon = getIcon(notification.type);
    const iconColor = getIconColor(notification.type);

    return (
        <div
            onClick={handleClick}
            className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-colors ${notification.read
                ? 'hover:bg-accent/50'
                : 'bg-primary/5 hover:bg-primary/10'
                }`}
        >
            {/* Icon */}
            <div className={`flex-shrink-0 mt-1`}>
                <div className={`h-8 w-8 rounded-full bg-background flex items-center justify-center`}>
                    <Icon className={`h-4 w-4 ${iconColor}`} />
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-medium ${!notification.read && 'font-semibold'}`}>
                        {notification.title}
                    </p>
                    {!notification.read && (
                        <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1" />
                    )}
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">
                    {notification.message}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                </p>
            </div>
        </div>
    );
}
