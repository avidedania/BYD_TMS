"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Calendar, User, Briefcase, Building2, Clock, Flag, FileText, Play, Square, Loader2, MoreVertical, CheckCircle2, Paperclip, MessageSquare } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { StopTimerDialog } from "./StopTimerDialog";
import { SelectProcessDialog } from "./SelectProcessDialog";
import { SelectSubtaskDialog } from "./SelectSubtaskDialog";
import { FileUpload } from "@/components/attachments/FileUpload";
import { UnifiedAttachmentList } from "@/components/attachments/UnifiedAttachmentList";
import { CommentSection } from "@/components/comments/CommentSection";
import { format } from "date-fns";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TaskDetailsDialogProps {
    open: boolean;
    onClose: () => void;
    task: any;
    viewMode?: 'admin' | 'employee' | 'client';
    onUpdate?: () => void;
}

const statusColors: Record<string, string> = {
    pending: "secondary",
    in_progress: "default",
    completed: "outline",
    blocked: "destructive",
};

const priorityColors: Record<string, string> = {
    low: "outline",
    medium: "secondary",
    high: "destructive",
};

export function TaskDetailsDialog({ open, onClose, task, viewMode = 'admin', onUpdate }: TaskDetailsDialogProps) {
    const { toast } = useToast();
    const [activeTimer, setActiveTimer] = useState<any>(null);
    const [otherActiveTimer, setOtherActiveTimer] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [timeEntries, setTimeEntries] = useState<any[]>([]);
    const [totalDuration, setTotalDuration] = useState<string>("0h 0m");
    const [showStopDialog, setShowStopDialog] = useState(false);
    const [showProcessDialog, setShowProcessDialog] = useState(false);
    const [showSubtaskDialog, setShowSubtaskDialog] = useState(false);
    const [taskProcesses, setTaskProcesses] = useState<any[]>([]);
    const [subtasks, setSubtasks] = useState<any[]>([]);
    const [localTask, setLocalTask] = useState<any>(null);
    const [expandedProcessId, setExpandedProcessId] = useState<string | null>(null);
    const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);

    const [refreshAttachments, setRefreshAttachments] = useState(0);
    const commentsRef = useRef<HTMLDivElement>(null);

    const toggleProcessLogs = (processId: string) => {
        setExpandedProcessId(current => current === processId ? null : processId);
    };

    useEffect(() => {
        if (open && task?.id) {
            setLocalTask(task);
            fetchTaskDetails();
            fetchTimeHistory();
            if (viewMode === 'employee') {
                checkActiveTimer();
            }
        }
    }, [open, task?.id, viewMode]);

    const fetchTaskDetails = async () => {
        if (!task?.id) return;
        try {
            const response = await fetch(`/api/tasks/${task.id}`);
            const data = await response.json();
            if (data.success) {
                setLocalTask(data.data);
                if (data.data.task_processes) {
                    setTaskProcesses(data.data.task_processes.sort((a: any, b: any) => a.sequence_order - b.sequence_order));
                }
                if (data.data.subtasks) {
                    setSubtasks(data.data.subtasks.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
                }
            }
        } catch (error) {
            console.error('Error fetching task details:', error);
        }
    };

    const fetchTimeHistory = async () => {
        try {
            const response = await fetch(`/api/time-entries?task_id=${task.id}`);
            const data = await response.json();
            if (data.success) {
                setTimeEntries(data.data);
                calculateTotalDuration(data.data);
            }
        } catch (error) {
            console.error('Error fetching time history:', error);
        }
    };

    const calculateTotalDuration = (entries: any[]) => {
        const totalMinutes = entries.reduce((acc, entry) => {
            if (entry.end_time) {
                const start = new Date(entry.start_time);
                const end = new Date(entry.end_time);
                return acc + (end.getTime() - start.getTime()) / (1000 * 60);
            }
            return acc;
        }, 0);

        const hours = Math.floor(totalMinutes / 60);
        const minutes = Math.floor(totalMinutes % 60);
        setTotalDuration(`${hours}h ${minutes}m`);
    };

    const calculateProcessTime = (processId: string) => {
        const processEntries = timeEntries.filter((entry: any) => entry.process?.id === processId);
        const totalMinutes = processEntries.reduce((acc: number, entry: any) => {
            if (entry.end_time) {
                const start = new Date(entry.start_time);
                const end = new Date(entry.end_time);
                return acc + (end.getTime() - start.getTime()) / (1000 * 60);
            }
            return acc;
        }, 0);

        if (totalMinutes === 0) return null;

        const hours = Math.floor(totalMinutes / 60);
        const minutes = Math.floor(totalMinutes % 60);
        return (`${hours}h ${minutes}m`);
    };

    const calculateSubtaskTime = (subtaskId: string) => {
        const subtaskEntries = timeEntries.filter((entry: any) => entry.subtask_id === subtaskId);
        const totalMinutes = subtaskEntries.reduce((acc: number, entry: any) => {
            if (entry.end_time) {
                const start = new Date(entry.start_time);
                const end = new Date(entry.end_time);
                return acc + (end.getTime() - start.getTime()) / (1000 * 60);
            }
            return acc;
        }, 0);

        if (totalMinutes === 0) return null;

        const hours = Math.floor(totalMinutes / 60);
        const minutes = Math.floor(totalMinutes % 60);
        return (`${hours}h ${minutes}m`);
    };

    const checkActiveTimer = async () => {
        try {
            const employeeId = localStorage.getItem('employee_id');
            if (!employeeId) return;

            // Fetch ALL active timers for this employee to verify state
            const response = await fetch(`/api/time-entries?employee_id=${employeeId}&active_only=true`);
            const data = await response.json();

            if (data.success && data.data.length > 0) {
                // We assume only one timer can be active at a time for an employee
                const globalActive = data.data[0];

                // Check if this timer belongs to the current task
                const isForCurrentTask =
                    (globalActive.task_assignment?.task?.id === task.id) ||
                    (localTask?.task_assignments?.some((ta: any) => ta.id === globalActive.task_assignment?.id));

                if (isForCurrentTask) {
                    setActiveTimer(globalActive);
                    setOtherActiveTimer(null);
                } else {
                    setActiveTimer(null);
                    setOtherActiveTimer(globalActive);
                }
            } else {
                setActiveTimer(null);
                setOtherActiveTimer(null);
            }
        } catch (error) {
            console.error('Error checking active timer:', error);
        }
    };

    const startTimer = async () => {
        setLoading(true);
        try {
            // 1. Check if task has subtasks
            const incompleteSubtasks = subtasks.filter(st => !st.is_completed);

            if (incompleteSubtasks.length > 0) {
                setShowSubtaskDialog(true);
                setLoading(false);
                return;
            }

            // 2. Check if task has processes (Legacy/Safety check)
            const processesResponse = await fetch(`/api/tasks/${task.id}`);
            const processesData = await processesResponse.json();

            if (processesData.success && processesData.data.task_processes && processesData.data.task_processes.length > 0) {
                const processes = processesData.data.task_processes.map((tp: any) => tp.process);
                setTaskProcesses(processesData.data.task_processes.sort((a: any, b: any) => a.sequence_order - b.sequence_order));

                if (processes.length > 1) {
                    setShowProcessDialog(true);
                    setLoading(false);
                    return;
                } else if (processes.length === 1) {
                    // Auto-select the single process
                    await startTimerWithContext(processes[0].id, null);
                    return;
                }
            }

            // No subtasks or processes, start normally
            await startTimerWithContext(null, null);

        } catch (error: any) {
            console.error('Error in start timer flow:', error);
            toast({
                title: "Error",
                description: "Failed to check task details",
                variant: "destructive",
            });
            setLoading(false);
        }
    };

    const startTimerWithContext = async (processId: string | null, subtaskId: string | null) => {
        try {
            const employeeId = localStorage.getItem('employee_id');
            if (!employeeId) {
                throw new Error('Employee ID not found. Please log in again.');
            }

            const response = await fetch('/api/time-entries/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    task_id: task.id,
                    employee_id: employeeId,
                    process_id: processId,
                    subtask_id: subtaskId
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast({
                    title: "Timer Started",
                    description: `Time tracking started for "${task.task_name}"`,
                });
                setActiveTimer(data.data);
                fetchTimeHistory();
                setShowProcessDialog(false);
                setShowSubtaskDialog(false);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to start timer",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleStopOtherTimerClick = () => {
        setShowStopDialog(true);
    };

    const handleStopTimerClick = () => {
        setShowStopDialog(true);
    };

    const confirmStopTimer = async (notes: string, attachment?: any) => {
        const timerToStop = activeTimer || otherActiveTimer;
        if (!timerToStop) return;

        setLoading(true);
        try {
            const response = await fetch(`/api/time-entries/${timerToStop.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    end_time: new Date().toISOString(),
                    notes: notes,
                    attachment: attachment
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast({
                    title: "Timer Stopped",
                    description: "Time entry has been saved successfully.",
                });
                setActiveTimer(null);
                setOtherActiveTimer(null);
                setShowStopDialog(false);
                fetchTimeHistory();
                checkActiveTimer();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to stop timer",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleProcessToggle = async (processId: string, currentStatus: boolean) => {
        try {
            const response = await fetch(`/api/task-processes/${processId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_completed: !currentStatus }),
            });
            const data = await response.json();
            if (data.success) {
                fetchTaskDetails();
                onUpdate?.();
            }
        } catch (error) {
            console.error('Error toggling process:', error);
            toast({
                title: "Error",
                description: "Failed to update process status",
                variant: "destructive",
            });
        }
    };

    const handleSubtaskToggle = async (subtaskId: string, currentStatus: boolean) => {
        try {
            const response = await fetch(`/api/subtasks/${subtaskId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_completed: !currentStatus }),
            });
            const data = await response.json();
            if (data.success) {
                fetchTaskDetails();
                onUpdate?.();
            } else {
                throw new Error(data.error || "Failed to update subtask");
            }
        } catch (error: any) {
            console.error('Error toggling subtask:', error);
            toast({
                title: "Error",
                description: error.message || "Failed to update subtask status",
                variant: "destructive",
            });
        }
    };

    const formatDate = (date: string | null) => {
        if (!date) return "Not set";
        return new Date(date).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    const calculateProgress = () => {
        if (!taskProcesses || taskProcesses.length === 0) return 0;
        const completed = taskProcesses.filter((tp: any) => tp.is_completed).length;
        return Math.round((completed / taskProcesses.length) * 100);
    };

    const progress = calculateProgress();

    if (!localTask) return null;

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-2xl flex items-center justify-between">
                        {localTask.task_name}
                        {taskProcesses.length > 0 && (
                            <Badge variant="outline" className="ml-4 text-sm font-normal">
                                {progress}% Complete
                            </Badge>
                        )}
                    </DialogTitle>
                    <DialogDescription>
                        Complete task details and information
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-4">
                    {/* Status, Priority, Total Time */}
                    <div className="flex gap-4">
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground mb-2">Status</p>
                            <Badge variant={statusColors[localTask.status || 'pending'] as any}>
                                {(localTask.status || 'pending').replace("_", " ").toUpperCase()}
                            </Badge>
                        </div>
                        {localTask.priority && (
                            <div className="flex-1">
                                <p className="text-sm font-medium text-muted-foreground mb-2">Priority</p>
                                <Badge variant={priorityColors[localTask.priority] as any}>
                                    <Flag className="h-3 w-3 mr-1" />
                                    {localTask.priority.toUpperCase()}
                                </Badge>
                            </div>
                        )}
                        <div className="flex-1">
                            <p className="text-sm font-medium text-muted-foreground mb-2">Total Time</p>
                            <Badge variant={activeTimer ? "default" : "outline"} className="text-sm py-1 px-3">
                                <Clock className={`h-3 w-3 mr-2 ${activeTimer ? "animate-pulse" : ""}`} />
                                {totalDuration}
                            </Badge>
                        </div>
                    </div>

                    <Separator />

                    {/* Processes List - NEW */}
                    {taskProcesses.length > 0 && (
                        <>
                            <div>
                                <div className="flex items-center gap-2 mb-4">
                                    <div className="h-4 w-4 rounded-full border-2 border-primary" />
                                    <p className="text-sm font-medium">Task Processes</p>
                                </div>
                                <div className="space-y-2">
                                    {taskProcesses.map((tp) => {
                                        const timeSpent = calculateProcessTime(tp.process?.id);
                                        const isExpanded = expandedProcessId === tp.process?.id;
                                        const processEntries = timeEntries.filter(e => e.process?.id === tp.process?.id);

                                        return (
                                            <div key={tp.id} className="bg-muted/30 rounded-md border overflow-hidden transition-all duration-200">
                                                <div className="flex items-center justify-between p-3">
                                                    <div
                                                        className="flex flex-col gap-1 cursor-pointer flex-1"
                                                        onClick={() => toggleProcessLogs(tp.process?.id)}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span className={`${tp.is_completed ? "line-through text-muted-foreground" : "font-medium"}`}>
                                                                {tp.process?.name}
                                                            </span>
                                                            {tp.is_completed && <Badge variant="outline" className="text-xs py-0 h-5 bg-green-50 text-green-700 border-green-200"><CheckCircle2 className="w-3 h-3 mr-1" /> Done</Badge>}
                                                        </div>
                                                        {timeSpent && (
                                                            <Badge variant="secondary" className="w-fit text-xs font-normal py-0 h-5">
                                                                <Clock className="w-3 h-3 mr-1 opacity-70" /> {timeSpent}
                                                            </Badge>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {viewMode === 'employee' && (
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                                                        <MoreVertical className="h-4 w-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end">
                                                                    {!tp.is_completed && !activeTimer && (
                                                                        <DropdownMenuItem onClick={() => startTimerWithContext(tp.process_id, null)}>
                                                                            <Play className="h-4 w-4 mr-2" />
                                                                            Start Timer
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    <DropdownMenuItem onClick={() => handleProcessToggle(tp.id, tp.is_completed)}>
                                                                        {tp.is_completed ? (
                                                                            <>
                                                                                <Square className="h-4 w-4 mr-2" />
                                                                                Mark Incomplete
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <CheckCircle2 className="h-4 w-4 mr-2" />
                                                                                Submit Process
                                                                            </>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Expandable History Section */}
                                                <div className={`
                                                border-t border-dashed bg-background/50 text-sm overflow-hidden transition-all duration-300 ease-in-out
                                                ${isExpanded ? "max-h-96 opacity-100 p-3" : "max-h-0 opacity-0 p-0 border-none"}
                                            `}>
                                                    {processEntries.length > 0 ? (
                                                        <div className="space-y-3 pl-2 border-l-2 border-primary/10 ml-1">
                                                            {processEntries.map(entry => (
                                                                <div key={entry.id} className="relative">
                                                                    <div className="absolute -left-[13px] top-1.5 h-2 w-2 rounded-full bg-primary/20"></div>
                                                                    <div className="flex justify-between items-start text-xs text-muted-foreground mb-1">
                                                                        <span>{format(new Date(entry.start_time), 'MMM d, yyyy')}</span>
                                                                        <span>
                                                                            {format(new Date(entry.start_time), 'h:mm a')} -
                                                                            {entry.end_time ? format(new Date(entry.end_time), 'h:mm a') : 'Now'}
                                                                        </span>
                                                                    </div>
                                                                    {entry.notes ? (
                                                                        <p className="text-foreground/90 italic">"{entry.notes}"</p>
                                                                    ) : (
                                                                        <span className="text-muted-foreground/50 italic">No notes</span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-muted-foreground text-xs italic p-2 text-center">No time logs for this process yet.</p>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                                <div className="w-full bg-secondary h-2 rounded-full mt-4 overflow-hidden">
                                    <div
                                        className="bg-primary h-full transition-all duration-500 ease-in-out"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                            <Separator />
                        </>
                    )}

                    {/* Subtasks Section - NEW */}
                    {subtasks.length > 0 && (
                        <>
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <div className="h-4 w-4 rounded-full border-2 border-primary" />
                                        <p className="text-sm font-medium">Subtasks</p>
                                    </div>
                                    <span className="text-xs text-muted-foreground">
                                        {subtasks.filter(st => st.is_completed).length}/{subtasks.length} Completed
                                    </span>
                                </div>
                                <div className="space-y-2">
                                    {subtasks.map((st) => {
                                        const timeSpent = calculateSubtaskTime(st.id);
                                        return (
                                            <div key={st.id}
                                                className={`flex items-center gap-3 p-3 rounded-md border transition-colors ${st.is_completed ? 'bg-muted/50 border-transparent' : 'bg-background border-border hover:border-primary/50'}`}
                                            >
                                                <div
                                                    className={`h-5 w-5 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${st.is_completed ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/30 hover:border-primary'}`}
                                                    onClick={() => viewMode === 'employee' && handleSubtaskToggle(st.id, st.is_completed)}
                                                >
                                                    {st.is_completed && <CheckCircle2 className="h-3.5 w-3.5" />}
                                                </div>
                                                <div className="flex-1 flex justify-between items-center">
                                                    <span className={`text-sm ${st.is_completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                                        {st.title}
                                                    </span>
                                                    {timeSpent && (
                                                        <Badge variant="secondary" className="w-fit text-xs font-normal py-0 h-5">
                                                            <Clock className="w-3 h-3 mr-1 opacity-70" /> {timeSpent}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                            <Separator />
                        </>
                    )}

                    {/* Description */}
                    {localTask.description && (
                        <>
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <FileText className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Description</p>
                                </div>
                                <p className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                                    {localTask.description}
                                </p>
                            </div>
                            <Separator />
                        </>
                    )}

                    {/* Comments Section */}
                    <div ref={commentsRef}>
                        <CommentSection taskId={localTask.id} />
                    </div>
                    <Separator />

                    {/* Attachments Section */}
                    <div>
                        <div className="flex items-center gap-2 mb-4">
                            <Paperclip className="h-4 w-4 text-muted-foreground" />
                            <p className="text-sm font-medium">Attachments</p>
                        </div>
                        <div className="space-y-4">
                            <UnifiedAttachmentList taskId={localTask.id} refreshTrigger={refreshAttachments} />
                            {viewMode !== 'client' && (
                                <FileUpload
                                    jobProcessId={localTask.id}
                                    jobId={localTask.job?.id}
                                    onUploadComplete={() => setRefreshAttachments(prev => prev + 1)}
                                />
                            )}
                        </div>
                    </div>
                    <Separator />

                    {/* Job and Client Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Job</p>
                            </div>
                            <p className="text-sm">
                                {localTask.job?.job_name || "Not assigned"}
                            </p>
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Client</p>
                            </div>
                            <p className="text-sm">
                                {localTask.job?.client?.company_name || "Not assigned"}
                            </p>
                        </div>
                    </div>

                    <Separator />

                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Start Date</p>
                            </div>
                            <p className="text-sm">{formatDate(localTask.start_date)}</p>
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Due Date</p>
                            </div>
                            <p className="text-sm">{formatDate(localTask.due_date)}</p>
                        </div>
                    </div>

                    <Separator />

                    {/* Assigned Info */}
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <p className="text-sm font-medium">
                                {viewMode === 'employee' ? 'Team Members' : 'Assigned To'}
                            </p>
                        </div>
                        {localTask.task_assignments && localTask.task_assignments.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                                {localTask.task_assignments.map((assignment: any, idx: number) => (
                                    <Badge key={idx} variant="outline">
                                        {assignment.employee?.full_name || "Unknown"}
                                    </Badge>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">No contributors assigned</p>
                        )}
                        <div className="mt-2">
                            <Button variant="ghost" size="sm" onClick={() => commentsRef.current?.scrollIntoView({ behavior: 'smooth' })} className="pl-0 text-muted-foreground hover:text-primary">
                                <MessageSquare className="h-4 w-4 mr-2" />
                                Add Comment
                            </Button>
                        </div>
                    </div>


                </div>

                {/* Timer Controls */}
                {viewMode === 'employee' && (
                    <>
                        <Separator className="my-6" />
                        <div className="flex flex-col sm:flex-row justify-end gap-2 items-center">
                            {/* Submit Task Button */}
                            {localTask.status !== 'completed' && (progress === 100 || (!taskProcesses || taskProcesses.length === 0)) && (
                                <Button
                                    variant="outline"
                                    onClick={async () => {
                                        if (confirm("Are you sure you want to mark this task as completed?")) {
                                            try {
                                                const response = await fetch(`/api/tasks/${task.id}`, {
                                                    method: 'PATCH',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ status: 'completed' }),
                                                });
                                                if (response.ok) {
                                                    toast({ title: "Task Completed", description: "Task has been marked as completed." });
                                                    onUpdate?.();
                                                    onClose();
                                                } else {
                                                    throw new Error("Failed to update task");
                                                }
                                            } catch (e) {
                                                toast({ title: "Error", description: "Could not complete task", variant: "destructive" });
                                            }
                                        }
                                    }}
                                    className="mr-auto"
                                >
                                    <FileText className="h-4 w-4 mr-2" />
                                    Submit Task
                                </Button>
                            )}

                            {otherActiveTimer && (
                                <div className="flex items-center gap-2 text-sm text-yellow-600 bg-yellow-50 px-3 py-2 rounded-md border border-yellow-200 w-full sm:w-auto">
                                    <span className="truncate max-w-[200px]">
                                        Timer running on: <strong>{otherActiveTimer.task_assignment?.task?.task_name || "Another Task"}</strong>
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handleStopOtherTimerClick}
                                        disabled={loading}
                                        className="whitespace-nowrap h-7 text-xs border-yellow-600 text-yellow-700 hover:bg-yellow-100"
                                    >
                                        Stop It
                                    </Button>
                                </div>
                            )}

                            {activeTimer ? (
                                <Button
                                    variant="destructive"
                                    onClick={handleStopTimerClick}
                                    disabled={loading}
                                    className="w-full sm:w-auto"
                                >
                                    <Square className="h-4 w-4 mr-2" />
                                    Stop Timer
                                </Button>
                            ) : (
                                <Button
                                    variant="default"
                                    onClick={startTimer}
                                    disabled={loading || localTask.status === 'completed' || !!otherActiveTimer}
                                    className="w-full sm:w-auto"
                                >
                                    {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
                                    Start Timer
                                </Button>
                            )}
                        </div>
                    </>
                )}

                <StopTimerDialog
                    open={showStopDialog}
                    onClose={() => setShowStopDialog(false)}
                    onConfirm={confirmStopTimer}
                    loading={loading}
                    taskName={(activeTimer || otherActiveTimer)?.task_assignment?.task?.task_name}
                    processName={(activeTimer || otherActiveTimer)?.process?.name}
                />

                <SelectProcessDialog
                    open={showProcessDialog}
                    onClose={() => {
                        setShowProcessDialog(false);
                        setLoading(false);
                    }}
                    onConfirm={(processId) => startTimerWithContext(processId, null)}
                    processes={taskProcesses.map(tp => tp.process)}
                    loading={loading}
                />
                <SelectSubtaskDialog
                    open={showSubtaskDialog}
                    onClose={() => {
                        setShowSubtaskDialog(false);
                        setLoading(false);
                    }}
                    onConfirm={(subtaskId) => startTimerWithContext(null, subtaskId)}
                    subtasks={subtasks}
                    taskName={localTask?.task_name}
                />
            </DialogContent>
        </Dialog>
    );
}
