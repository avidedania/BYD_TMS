"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Play, Square, Clock, Loader2 } from "lucide-react";
import { EmployeeSidebar } from "@/components/layout/EmployeeSidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { ManualTimeEntryDialog } from "@/components/tasks/ManualTimeEntryDialog";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number;
    notes?: string;
    task_assignment: {
        task: {
            task_name: string;
            job: {
                job_name: string;
                client: {
                    company_name: string;
                };
            };
        };
    };
}

export default function EmployeeTimeTrackingPage() {
    const { toast } = useToast();
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTimer, setActiveTimer] = useState<TimeEntry | null>(null);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        fetchTimeEntries();
        // Fetch data every 30 seconds
        const dataInterval = setInterval(fetchTimeEntries, 30000);

        // Update timer display every second
        const timerInterval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);

        return () => {
            clearInterval(dataInterval);
            clearInterval(timerInterval);
        };
    }, []);

    const fetchTimeEntries = async () => {
        try {
            const employeeId = localStorage.getItem('employee_id');
            if (!employeeId) {
                console.error('Employee ID not found');
                return;
            }

            const response = await fetch(`/api/time-entries?employee_id=${employeeId}`);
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
    };

    const formatDuration = (minutes?: number) => {
        if (!minutes) return "0h 0m";
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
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

    const stopTimer = async (entryId: string) => {
        try {
            const response = await fetch(`/api/time-entries/${entryId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ end_time: new Date().toISOString() }),
            });

            const data = await response.json();
            if (data.success) {
                toast({
                    title: "Timer Stopped",
                    description: "Time entry has been saved successfully.",
                });
                fetchTimeEntries();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to stop timer",
                variant: "destructive",
            });
        }
    };

    return (
        <div className="flex h-screen">
            <EmployeeSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">Time Tracking</h1>
                            <p className="text-sm text-muted-foreground">Track time on your tasks</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <ManualTimeEntryDialog onEntryAdded={fetchTimeEntries} />
                            <ThemeToggle />
                        </div>
                    </div>
                </header>

                {/* Content */}
                <div className="p-6 space-y-6 max-w-6xl mx-auto">
                    {/* Active Timer Card */}
                    {activeTimer && (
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
                                            {activeTimer.task_assignment.task.task_name}
                                        </h3>
                                        <div className="flex items-center text-sm text-muted-foreground gap-2">
                                            <span>{activeTimer.task_assignment.task.job.client.company_name}</span>
                                            <span>•</span>
                                            <span>{activeTimer.task_assignment.task.job.job_name}</span>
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
                                            onClick={() => stopTimer(activeTimer.id)}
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
                                        Start a timer from your tasks to begin tracking time
                                    </p>
                                </div>
                            ) : (
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Task</TableHead>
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
                                                        {entry.task_assignment.task.task_name}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-sm">
                                                            <p>{entry.task_assignment.task.job.client.company_name}</p>
                                                            <p className="text-muted-foreground">
                                                                {entry.task_assignment.task.job.job_name}
                                                            </p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>{formatDateTime(entry.start_time)}</TableCell>
                                                    <TableCell>
                                                        {entry.end_time ? formatDateTime(entry.end_time) : "-"}
                                                    </TableCell>
                                                    <TableCell>
                                                        {entry.end_time ? (
                                                            formatDuration(entry.duration_minutes)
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
                </div>
            </div>
        </div>
    );
}
