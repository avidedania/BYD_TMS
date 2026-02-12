"use client";

import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { Loader2, CheckSquare, Search, Filter, Briefcase, Calendar, Info, Circle, CheckCircle2, Clock, Building2 } from "lucide-react";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Send } from "lucide-react";
import { isToday, isYesterday, isSameWeek, isSameMonth, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/client";

interface Task {
    id: string;
    task_name: string;
    status: string;
    priority: string;
    due_date?: string;
    created_at: string; // Used for "Time Assigned" filter
    description?: string;
    job_process?: {
        id: string;
        status?: string;
        process: {
            id: string;
            name: string;
            sequence_number: number;
        }
    };
    job: {
        id: string;
        job_name: string;
        client: {
            company_name: string;
        };
    };
    task_assignments?: {
        employee: {
            full_name: string;
        }
    }[];
}

export default function EmployeeTasksPage() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    // Filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [timeFilter, setTimeFilter] = useState("all_time");

    useEffect(() => {
        fetchTasks();
    }, []);

    const fetchTasks = async () => {
        try {
            const response = await fetch('/api/tasks');
            const data = await response.json();

            if (data.success) {
                setTasks(data.data);
            }
        } catch (error) {
            console.error('Error fetching tasks:', error);
            toast.error("Failed to load tasks");
        } finally {
            setLoading(false);
        }
    };

    // Realtime Subscription
    useEffect(() => {
        const supabase = createClient();

        const channel = supabase
            .channel('employee-tasks-realtime')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'tasks'
                },
                (payload) => {
                    console.log('Realtime update received (Tasks):', payload);
                    fetchTasks();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'job_processes'
                },
                (payload) => {
                    console.log('Realtime update received (Job Processes):', payload);
                    fetchTasks();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'completed': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800';
            case 'in_progress': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800';
            case 'blocked': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800';
            default: return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700';
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400 border-red-100 dark:border-red-800';
            case 'medium': return 'text-orange-600 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-400 border-orange-100 dark:border-orange-800';
            case 'low': return 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400 border-blue-100 dark:border-blue-800';
            default: return 'text-gray-600 bg-gray-50 dark:bg-gray-800 dark:text-gray-400 border-gray-100 dark:border-gray-700';
        }
    };

    const handleRowClick = (task: Task) => {
        setSelectedTask(task);
        setIsDetailsOpen(true);
    };

    const handleSubmitProcess = async (processId: string, target: 'admin' | 'client') => {
        try {
            const status = target === 'admin' ? 'submitted_to_admin' : 'submitted_to_client';
            const response = await fetch(`/api/job-processes/${processId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            const data = await response.json();
            if (data.success) {
                toast.success(`Process submitted to ${target}`);
                fetchTasks(); // Refresh list
            } else {
                toast.error(data.error || 'Failed to submit process');
            }
        } catch (error) {
            console.error('Error submitting process:', error);
            toast.error('Failed to submit process');
        }
    };

    // Filter Logic
    const filteredTasks = tasks.filter(task => {
        const matchesSearch =
            task.task_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            task.job.job_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            task.job.client.company_name.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesStatus = statusFilter === "all" || task.status === statusFilter;
        const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;

        // Time Filter Logic
        let matchesTime = true;
        if (timeFilter !== "all_time" && task.created_at) {
            const date = parseISO(task.created_at);
            const now = new Date();

            switch (timeFilter) {
                case "today":
                    matchesTime = isToday(date);
                    break;
                case "yesterday":
                    matchesTime = isYesterday(date);
                    break;
                case "this_week":
                    matchesTime = isSameWeek(date, now);
                    break;
                case "this_month":
                    matchesTime = isSameMonth(date, now);
                    break;
                default:
                    matchesTime = true;
            }
        }

        return matchesSearch && matchesStatus && matchesPriority && matchesTime;
    });

    // Grouping Logic
    const groupedTasks = filteredTasks.reduce((acc: any, task) => {
        const jobId = task.job.id;
        if (!acc[jobId]) {
            acc[jobId] = {
                id: jobId,
                jobName: task.job.job_name,
                jobNumber: task.job.job_number,
                clientName: task.job.client.company_name,
                processes: {}
            };
        }

        const processId = task.job_process?.process?.id || 'unknown';
        if (!acc[jobId].processes[processId]) {
            acc[jobId].processes[processId] = {
                id: processId,
                name: task.job_process?.process?.name || 'Uncategorized Tasks',
                sequence: task.job_process?.process?.sequence_number || 999,
                status: task.job_process?.status,
                tasks: []
            };
        }

        acc[jobId].processes[processId].tasks.push(task);
        return acc;
    }, {});

    const sortedJobGroups = Object.values(groupedTasks).sort((a: any, b: any) =>
        a.jobName.localeCompare(b.jobName)
    );

    return (
        <div className="space-y-6">
            <DashboardHeader
                title="My Tasks"
                description="Manage your assigned tasks and workflows"
            />

            <div className="space-y-8">
                {/* Filters Bar */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-lg border shadow-sm">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search tasks, jobs, or clients..."
                            className="pl-10 h-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-wrap gap-3 w-full md:w-auto">
                        <Select value={timeFilter} onValueChange={setTimeFilter}>
                            <SelectTrigger className="w-[150px] h-9">
                                <div className="flex items-center gap-2">
                                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                    <SelectValue placeholder="Assigned Time" />
                                </div>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all_time">All Time</SelectItem>
                                <SelectItem value="today">Today</SelectItem>
                                <SelectItem value="yesterday">Yesterday</SelectItem>
                                <SelectItem value="this_week">This Week</SelectItem>
                                <SelectItem value="this_month">This Month</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-[140px] h-9">
                                <div className="flex items-center gap-2">
                                    <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                                    <SelectValue placeholder="Status" />
                                </div>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                            <SelectTrigger className="w-[140px] h-9">
                                <div className="flex items-center gap-2">
                                    <Info className="h-3.5 w-3.5 text-muted-foreground" />
                                    <SelectValue placeholder="Priority" />
                                </div>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priorities</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                            </SelectContent>
                        </Select>

                        {(searchQuery || statusFilter !== 'all' || priorityFilter !== 'all' || timeFilter !== 'all_time') && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearchQuery("");
                                    setStatusFilter("all");
                                    setPriorityFilter("all");
                                    setTimeFilter("all_time");
                                }}
                                className="h-9 px-3"
                            >
                                Clear
                            </Button>
                        )}
                    </div>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 space-y-4">
                        <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        <p className="text-muted-foreground">Loading your tasks...</p>
                    </div>
                ) : sortedJobGroups.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 border-2 border-dashed rounded-xl bg-muted/20">
                        <div className="bg-primary/10 p-4 rounded-full">
                            <CheckSquare className="h-10 w-10 text-primary" />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold">No tasks found</h3>
                            <p className="text-muted-foreground">You don't have any tasks matching your filters.</p>
                        </div>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearchQuery("");
                                setStatusFilter("all");
                                setPriorityFilter("all");
                                setTimeFilter("all_time");
                            }}
                        >
                            Clear All Filters
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {sortedJobGroups.map((jobGroup: any) => (
                            <Card key={jobGroup.id} className="overflow-hidden border shadow-sm hover:shadow-md transition-shadow">
                                <CardContent className="p-6">
                                    {/* Job Header - Enhanced */}
                                    <div className="mb-6 pb-4 border-b">
                                        <div className="flex items-start justify-between gap-4 mb-4">
                                            <div className="flex-1">
                                                {/* Client Info - Prominent */}
                                                <div className="flex items-center gap-2 mb-3">
                                                    <Building2 className="h-5 w-5 text-primary flex-shrink-0" />
                                                    <div>
                                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Client</p>
                                                        <p className="text-lg font-bold text-foreground">{jobGroup.clientName}</p>
                                                    </div>
                                                </div>
                                                {/* Job Info */}
                                                <div className="flex items-center gap-2">
                                                    <Briefcase className="h-5 w-5 text-primary flex-shrink-0" />
                                                    <div>
                                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Job</p>
                                                        <h3 className="text-xl font-bold text-foreground">{jobGroup.jobName}</h3>
                                                        {jobGroup.jobNumber && (
                                                            <p className="text-xs font-mono text-muted-foreground mt-1">{jobGroup.jobNumber}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            {jobGroup.jobNumber && (
                                                <Badge variant="outline" className="font-mono text-sm px-3 py-1.5 h-auto">
                                                    {jobGroup.jobNumber}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    {/* Timeline Processes */}
                                    <div className="space-y-0">
                                        {Object.values(jobGroup.processes)
                                            .sort((a: any, b: any) => a.sequence - b.sequence)
                                            .map((processGroup: any, index: number, arr: any[]) => (
                                                <div key={processGroup.id} className="relative pl-6 pb-6 last:pb-0">
                                                    {/* Timeline Line */}
                                                    {index !== arr.length - 1 && (
                                                        <div className="absolute left-[9px] top-6 bottom-0 w-px bg-border group-hover:bg-primary/20 transition-colors" />
                                                    )}

                                                    {/* Timeline Dot */}
                                                    <div className={`absolute left-0 top-1.5 h-[18px] w-[18px] rounded-full border-2 flex items-center justify-center bg-background z-10
                                                        ${processGroup.status === 'completed' || processGroup.status === 'approved' ? 'border-green-500 text-green-500' : 'border-primary/50 text-primary'}`}>
                                                        {processGroup.status === 'completed' || processGroup.status === 'approved' ? <CheckCircle2 className="h-3 w-3 fill-current" /> : <Circle className="h-2 w-2 fill-current" />}
                                                    </div>

                                                    {/* Process Header */}
                                                    <div className="flex items-center justify-between mb-3 relative -top-1">
                                                        <h4 className="font-semibold text-foreground flex items-center gap-2">
                                                            {processGroup.name}
                                                            {processGroup.status && (
                                                                <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal uppercase tracking-wider">
                                                                    {processGroup.status.replace(/_/g, ' ')}
                                                                </Badge>
                                                            )}
                                                        </h4>

                                                        {/* Process Actions */}
                                                        {processGroup.status && processGroup.status !== 'approved' && (
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="icon" className="h-6 w-6 -mr-2 text-muted-foreground hover:text-foreground">
                                                                        <MoreHorizontal className="h-4 w-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end">
                                                                    <DropdownMenuItem onClick={() => handleSubmitProcess(processGroup.id, 'admin')}>
                                                                        <Send className="mr-2 h-4 w-4" />
                                                                        Submit to Admin
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        )}
                                                    </div>

                                                    {/* Task List */}
                                                    <div className="space-y-2">
                                                        {processGroup.tasks.map((task: Task) => (
                                                            <div
                                                                key={task.id}
                                                                onClick={() => handleRowClick(task)}
                                                                className="group/task flex items-start gap-3 p-2.5 rounded-lg border bg-muted/20 hover:bg-muted/50 hover:border-primary/30 transition-all cursor-pointer"
                                                            >
                                                                <div className={`mt-1 h-3 w-3 rounded-full border ${task.status === 'completed' ? 'bg-green-500 border-green-500' : 'border-muted-foreground/40'}`} />
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex justify-between gap-2">
                                                                        <span className={`text-sm font-medium truncate ${task.status === 'completed' ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                                                                            {task.task_name}
                                                                        </span>
                                                                        {task.priority === 'high' && (
                                                                            <Badge variant="destructive" className="h-4 text-[10px] px-1 py-0 shadow-none">High</Badge>
                                                                        )}
                                                                    </div>
                                                                    {task.due_date && (
                                                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                                                            <Calendar className="h-3 w-3" />
                                                                            <span>{new Date(task.due_date).toLocaleDateString()}</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Task Details Dialog */}
            <TaskDetailsDialog
                open={isDetailsOpen}
                onClose={() => setIsDetailsOpen(false)}
                task={selectedTask}
                viewMode="employee"
                onUpdate={fetchTasks}
            />
        </div>
    );
}
