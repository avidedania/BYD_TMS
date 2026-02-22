
"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Play, Square, Clock, Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { ManualProcessTimeEntryDialog } from "@/components/processes/ManualProcessTimeEntryDialog";
import { StopTimerDialog } from "@/components/processes/StopTimerDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useTimeEntriesRealtime } from "@/hooks/use-realtime-subscription";
import { getJobProcessDisplayName } from "@/lib/process-display";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number; // Calculated on backend or frontend?
    notes?: string;
    job_process_assignment: {
        job_process: {
            is_revision?: boolean;
            revision_number?: number | null;
            process: {
                name: string;
            };
            job: {
                job_name: string;
                client: {
                    company_name: string;
                };
            };
        };
    };
}

export default function ContributorTimeTrackingPage() {
    const { user } = useAuth();
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTimer, setActiveTimer] = useState<TimeEntry | null>(null);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [stopDialogOpen, setStopDialogOpen] = useState(false);

    useEffect(() => {
        if (user?.id) {
            fetchTimeEntries();
            // Fetch data every 30 seconds
            const dataInterval = setInterval(fetchTimeEntries, 30000);
            return () => clearInterval(dataInterval);
        }
    }, [user?.id]);

    useEffect(() => {
        // Update timer display every second
        const timerInterval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timerInterval);
    }, []);

    const fetchTimeEntries = useCallback(async () => {
        try {
            if (!user?.id) return;

            const response = await fetch(`/api/time-entries?employee_id=${user.id}`);
            const data = await response.json();
            if (data.success) {
                setTimeEntries(data.data);
                const active = data.data.find((entry: TimeEntry) => !entry.end_time);
                setActiveTimer(active || null);
            }
        } catch (error) {
            console.error('Error fetching time entries:', error);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    // Real-time subscription for time entries updates
    useTimeEntriesRealtime(fetchTimeEntries, !!user?.id);

    const formatDuration = (minutes?: number) => {
        if (!minutes) return "0h 0m 0s";
        const hours = Math.floor(minutes / 60);
        const mins = Math.floor(minutes % 60);
        const secs = Math.round((minutes % 1) * 60);
        return `${hours}h ${mins}m ${secs}s`;
    };

    const formatDurationFromDates = (startTime: string, endTime: string) => {
        const start = new Date(startTime);
        const end = new Date(endTime);
        const diffMs = end.getTime() - start.getTime();
        
        if (diffMs < 0) return "0h 0m 0s";
        
        const seconds = Math.floor((diffMs / 1000) % 60);
        const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        
        return `${hours}h ${minutes}m ${seconds}s`;
    };

    const formatDateTime = (dateString: string) => {
        return new Date(dateString).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const calculateElapsedTime = (startTime: string) => {
        const start = new Date(startTime);
        const diffMs = currentTime.getTime() - start.getTime();

        if (diffMs < 0) return "0h 0m 0s";

        const seconds = Math.floor((diffMs / 1000) % 60);
        const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
        const hours = Math.floor((diffMs / (1000 * 60 * 60)));

        return `${hours}h ${minutes}m ${seconds}s`;
    };

    const handleStopClick = () => {
        setStopDialogOpen(true);
    };

    const handleTimerStopped = () => {
        setActiveTimer(null);
        fetchTimeEntries();
        // Notify header to stop showing timer
        window.dispatchEvent(new CustomEvent('timer-stopped'));
    };

    // Listen for timer stopped events from header
    useEffect(() => {
        const handleTimerStopped = () => {
            fetchTimeEntries();
        };
        window.addEventListener('timer-stopped', handleTimerStopped);
        return () => window.removeEventListener('timer-stopped', handleTimerStopped);
    }, []);

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            {/* Actions Bar */}
            <div className="flex items-center justify-end">
                <ManualProcessTimeEntryDialog onEntryAdded={fetchTimeEntries} />
            </div>

            {/* Active Timer Card */}
            {activeTimer && activeTimer.job_process_assignment && (
                <Card className="border-primary/50 shadow-md">
                    <CardHeader className="pb-3 border-b bg-muted/30">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                    <Clock className="h-4 w-4 text-primary animate-pulse" />
                                </div>
                                <div>
                                    <CardTitle className="text-lg">Active Session</CardTitle>
                                    <CardDescription>Currently tracking time</CardDescription>
                                </div>
                            </div>
                            <Badge variant="outline" className="text-xs font-normal">
                                Started {formatDateTime(activeTimer.start_time)}
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="space-y-1">
                                <h3 className="text-xl font-semibold tracking-tight">
                                    {getJobProcessDisplayName(activeTimer.job_process_assignment.job_process.process.name, { isRevision: activeTimer.job_process_assignment.job_process.is_revision, revisionNumber: activeTimer.job_process_assignment.job_process.revision_number })}
                                </h3>
                                <div className="flex items-center text-sm text-muted-foreground gap-2">
                                    <span>{activeTimer.job_process_assignment.job_process.job.client.company_name}</span>
                                    <span>•</span>
                                    <span>{activeTimer.job_process_assignment.job_process.job.job_name}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-6 bg-muted/50 p-3 rounded-lg border">
                                <div className="text-right px-2">
                                    <p className="text-xs uppercase text-muted-foreground font-semibold tracking-wider mb-1">Elapsed Time</p>
                                    <p className="text-3xl font-mono font-bold text-primary tabular-nums tracking-wide">
                                        {calculateElapsedTime(activeTimer.start_time)}
                                    </p>
                                </div>
                                <Separator orientation="vertical" className="h-10 mx-2 hidden md:block" />
                                <Button
                                    variant="destructive"
                                    size="lg"
                                    onClick={handleStopClick}
                                    className="shadow-sm min-w-[120px]"
                                >
                                    <Square className="h-4 w-4 mr-2" />
                                    Stop
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Time Entries Table */}
            <Card>
                <CardHeader>
                    <CardTitle>My Time Entries</CardTitle>
                    <CardDescription>Your recent time tracking history</CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : timeEntries.length === 0 ? (
                        <div className="text-center py-12">
                            <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                            <p className="text-muted-foreground">No time entries yet</p>
                            <p className="text-sm text-muted-foreground mt-2">
                                Start a timer from your processes to begin tracking time
                            </p>
                        </div>
                    ) : (
                        <div className="rounded-md border overflow-x-auto">
                            <Table className="min-w-[600px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Process</TableHead>
                                        <TableHead>Client / Job</TableHead>
                                        <TableHead>Start Time</TableHead>
                                        <TableHead>End Time</TableHead>
                                        <TableHead>Duration</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {timeEntries.map((entry) => (
                                        <TableRow key={entry.id}>
                                            <TableCell className="font-medium">
                                                {getJobProcessDisplayName(entry.job_process_assignment?.job_process?.process?.name ?? "Unknown Process", { isRevision: entry.job_process_assignment?.job_process?.is_revision, revisionNumber: entry.job_process_assignment?.job_process?.revision_number })}
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm">
                                                    <p>{entry.job_process_assignment?.job_process?.job?.client?.company_name}</p>
                                                    <p className="text-muted-foreground">
                                                        {entry.job_process_assignment?.job_process?.job?.job_name}
                                                    </p>
                                                </div>
                                            </TableCell>
                                            <TableCell>{formatDateTime(entry.start_time)}</TableCell>
                                            <TableCell>
                                                {entry.end_time ? formatDateTime(entry.end_time) : "-"}
                                            </TableCell>
                                            <TableCell>
                                                {entry.end_time ? (
                                                    formatDurationFromDates(entry.start_time, entry.end_time)
                                                ) : (
                                                    <span className="text-primary font-medium">
                                                        {calculateElapsedTime(entry.start_time)}
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {entry.end_time ? (
                                                    <Badge variant="outline">Completed</Badge>
                                                ) : (
                                                    <Badge variant="default">
                                                        <Clock className="h-3 w-3 mr-1 animate-pulse" />
                                                        Active
                                                    </Badge>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Stop Timer Dialog */}
            {activeTimer && (
                <StopTimerDialog
                    open={stopDialogOpen}
                    onOpenChange={setStopDialogOpen}
                    timeEntryId={activeTimer.id}
                    processName={getJobProcessDisplayName(activeTimer.job_process_assignment?.job_process?.process?.name ?? "Active Task", { isRevision: activeTimer.job_process_assignment?.job_process?.is_revision, revisionNumber: activeTimer.job_process_assignment?.job_process?.revision_number })}
                    elapsedTime={calculateElapsedTime(activeTimer.start_time)}
                    onSuccess={handleTimerStopped}
                />
            )}
        </div>
    );
}
