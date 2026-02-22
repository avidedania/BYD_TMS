"use client";

import { useEffect, useState } from "react";
import { NotificationItem } from "./NotificationItem";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Bell, CheckCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    link?: string;
    read: boolean;
    created_at: string;
}

interface NotificationPanelProps {
    onClose: () => void;
}

export function NotificationPanel({ onClose }: NotificationPanelProps) {
    const { toast } = useToast();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [markingAllRead, setMarkingAllRead] = useState(false);

    const fetchNotifications = async () => {
        try {
            const response = await fetch("/api/notifications?limit=10", { credentials: "include" });
            const data = await response.json();

            if (data.success) {
                setNotifications(data.data || []);
            }
        } catch (error) {
            console.error("Error fetching notifications:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
    }, []);

    const handleMarkAllRead = async () => {
        setMarkingAllRead(true);
        try {
            const response = await fetch("/api/notifications/mark-all-read", {
                method: "PUT",
                credentials: "include",
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: "Success",
                    description: "All notifications marked as read",
                });
                fetchNotifications();
            }
        } catch (error) {
            console.error("Error marking all as read:", error);
            toast({
                title: "Error",
                description: "Failed to mark all as read",
                variant: "destructive",
            });
        } finally {
            setMarkingAllRead(false);
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

    return (
        <div className="w-[380px] bg-card border rounded-lg shadow-lg">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b">
                <div>
                    <h3 className="font-semibold">Notifications</h3>
                    {unreadCount > 0 && (
                        <p className="text-xs text-muted-foreground">
                            {unreadCount} unread
                        </p>
                    )}
                </div>
                {unreadCount > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleMarkAllRead}
                        disabled={markingAllRead}
                    >
                        {markingAllRead ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <>
                                <CheckCheck className="h-4 w-4 mr-1" />
                                Mark all read
                            </>
                        )}
                    </Button>
                )}
            </div>

            {/* Notifications List */}
            <ScrollArea className="h-[400px]">
                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                        <Bell className="h-12 w-12 text-muted-foreground opacity-50 mb-2" />
                        <p className="text-sm text-muted-foreground">No notifications yet</p>
                    </div>
                ) : (
                    <div className="p-2 space-y-1">
                        {notifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onRead={fetchNotifications}
                            />
                        ))}
                    </div>
                )}
            </ScrollArea>
        </div>
    );
}
