"use client";

import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
    Loader2, 
    Clock, 
    Calendar,
    FileText,
    Paperclip,
    ExternalLink,
    Play,
    Square
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number;
    notes?: string;
    attachments?: string[];
}

interface TimeLogsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    processId: string;
    processName: string;
    jobName: string;
    clientName: string;
}

export function TimeLogsDialog({
    open,
    onOpenChange,
    processId,
    processName,
    jobName,
    clientName,
}: TimeLogsDialogProps) {
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open && processId) {
            fetchTimeEntries();
        }
    }, [open, processId]);

    const fetchTimeEntries = async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/time-entries?job_process_id=${processId}`);
            const data = await response.json();
            if (data.success) {
                setTimeEntries(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching time entries:', error);
        } finally {
            setLoading(false);
        }
    };

    const calculateDuration = (startTime: string, endTime?: string) => {
        if (!endTime) return null;
        
        const start = new Date(startTime);
        const end = new Date(endTime);
        const diffMs = end.getTime() - start.getTime();
        
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
        const seconds = Math.floor((diffMs / 1000) % 60);
        
        return `${hours}h ${minutes}m ${seconds}s`;
    };

    const calculateTotalTime = () => {
        let totalMs = 0;
        timeEntries.forEach(entry => {
            if (entry.start_time && entry.end_time) {
                const start = new Date(entry.start_time);
                const end = new Date(entry.end_time);
                totalMs += end.getTime() - start.getTime();
            }
        });
        
        const hours = Math.floor(totalMs / (1000 * 60 * 60));
        const minutes = Math.floor((totalMs / (1000 * 60)) % 60);
        return { hours, minutes };
    };

    const formatDateTime = (dateString: string) => {
        return new Date(dateString).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
        });
    };

    const getAttachmentUrl = async (path: string) => {
        const supabase = createClient();
        const { data } = supabase.storage.from('attachments').getPublicUrl(path);
        return data.publicUrl;
    };

    const openAttachment = async (path: string) => {
        const url = await getAttachmentUrl(path);
        window.open(url, '_blank');
    };

    const { hours, minutes } = calculateTotalTime();
    const completedEntries = timeEntries.filter(e => e.end_time);
    const activeEntry = timeEntries.find(e => !e.end_time);

    // Group entries by date
    const groupedEntries: { [date: string]: TimeEntry[] } = {};
    completedEntries.forEach(entry => {
        const date = new Date(entry.start_time).toDateString();
        if (!groupedEntries[date]) {
            groupedEntries[date] = [];
        }
        groupedEntries[date].push(entry);
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[85vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5 text-primary" />
                        Time Tracking Logs
                    </DialogTitle>
                    <DialogDescription>
                        View all time entries for this process.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
                    {/* Process Info */}
                    <div className="bg-muted/50 rounded-lg p-3">
                        <p className="font-semibold">{processName}</p>
                        <p className="text-sm text-muted-foreground">
                            {jobName} • {clientName}
                        </p>
                    </div>

                    {/* Summary Stats */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-primary/10 rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold text-primary">
                                {hours}h {minutes}m
                            </p>
                            <p className="text-xs text-muted-foreground">Total Time</p>
                        </div>
                        <div className="bg-muted rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold">{completedEntries.length}</p>
                            <p className="text-xs text-muted-foreground">Sessions</p>
                        </div>
                        <div className="bg-muted rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold">{Object.keys(groupedEntries).length}</p>
                            <p className="text-xs text-muted-foreground">Days Worked</p>
                        </div>
                    </div>

                    {/* Active Session */}
                    {activeEntry && (
                        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                            <div className="flex items-center gap-2 mb-1">
                                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                                    Active Session
                                </span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                Started {formatDateTime(activeEntry.start_time)}
                            </p>
                        </div>
                    )}

                    {/* Time Entries List */}
                    <ScrollArea className="flex-1 -mx-6 px-6">
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : completedEntries.length === 0 ? (
                            <div className="text-center py-12">
                                <Clock className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                                <p className="text-muted-foreground">No time entries yet</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {Object.entries(groupedEntries)
                                    .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
                                    .map(([date, entries]) => (
                                        <div key={date}>
                                            <div className="flex items-center gap-2 mb-2">
                                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                                <span className="text-sm font-medium">
                                                    {formatDate(entries[0].start_time)}
                                                </span>
                                                <Badge variant="secondary" className="text-xs">
                                                    {entries.length} session{entries.length !== 1 ? 's' : ''}
                                                </Badge>
                                            </div>
                                            <div className="space-y-2 ml-6">
                                                {entries.map((entry) => (
                                                    <div
                                                        key={entry.id}
                                                        className="bg-muted/30 rounded-lg p-3 border"
                                                    >
                                                        <div className="flex items-center justify-between mb-2">
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <Play className="h-3 w-3 text-green-500" />
                                                                <span>
                                                                    {new Date(entry.start_time).toLocaleTimeString([], { 
                                                                        hour: '2-digit', 
                                                                        minute: '2-digit' 
                                                                    })}
                                                                </span>
                                                                <span className="text-muted-foreground">→</span>
                                                                <Square className="h-3 w-3 text-red-500" />
                                                                <span>
                                                                    {entry.end_time && new Date(entry.end_time).toLocaleTimeString([], { 
                                                                        hour: '2-digit', 
                                                                        minute: '2-digit' 
                                                                    })}
                                                                </span>
                                                            </div>
                                                            <Badge variant="outline" className="font-mono">
                                                                {calculateDuration(entry.start_time, entry.end_time)}
                                                            </Badge>
                                                        </div>
                                                        
                                                        {entry.notes && (
                                                            <div className="flex items-start gap-2 mt-2 pt-2 border-t">
                                                                <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
                                                                <p className="text-sm text-muted-foreground flex-1">
                                                                    {entry.notes}
                                                                </p>
                                                            </div>
                                                        )}
                                                        
                                                        {entry.attachments && entry.attachments.length > 0 && (
                                                            <div className="flex items-center gap-2 mt-2 pt-2 border-t">
                                                                <Paperclip className="h-4 w-4 text-muted-foreground" />
                                                                <div className="flex flex-wrap gap-1">
                                                                    {entry.attachments.map((path, idx) => (
                                                                        <Button
                                                                            key={idx}
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            className="h-6 text-xs"
                                                                            onClick={() => openAttachment(path)}
                                                                        >
                                                                            File {idx + 1}
                                                                            <ExternalLink className="h-3 w-3 ml-1" />
                                                                        </Button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </ScrollArea>
                </div>
            </DialogContent>
        </Dialog>
    );
}
