"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Play, Square, Clock, Trash2, Loader2, Eye, BarChart3, Calendar } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number;
    notes?: string;
    employee: {
        full_name: string;
    };
    task_assignment: {
        task: {
            id: string;
            task_name: string;
            status: string;
            job: {
                id: string;
                job_name: string;
                client: {
                    id: string;
                    company_name: string;
                };
            };
        };
    };
}

interface ProcessTimeGroup {
    process_id: string;
    process_name: string;
    total_minutes: number;
    total_hours: string;
    entry_count: number;
    jobs: string[];
}

interface TaskTimeTotal {
    task_id: string;
    task_name: string;
    total_minutes: number;
    session_count: number;
    job_name: string;
    client_name: string;
}

export default function TimeTrackingPage() {
    const { toast } = useToast();
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [processTimeGroups, setProcessTimeGroups] = useState<ProcessTimeGroup[]>([]);
    const [taskTimeTotals, setTaskTimeTotals] = useState<TaskTimeTotal[]>([]);
    const [activeTimer, setActiveTimer] = useState<TimeEntry | null>(null);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [loading, setLoading] = useState(true);
    const [userRole, setUserRole] = useState<'admin' | 'employee' | 'client' | null>(null);

    const [myTasks, setMyTasks] = useState<any[]>([]);
    const [selectedTask, setSelectedTask] = useState("");
    const [timerNotes, setTimerNotes] = useState("");

    // Admin filters
    const [filterEmployee, setFilterEmployee] = useState("all");
    const [filterTask, setFilterTask] = useState("all");
    const [filterClient, setFilterClient] = useState("all");
    const [filterJob, setFilterJob] = useState("all");
    const [filterDateFrom, setFilterDateFrom] = useState("");
    const [filterDateTo, setFilterDateTo] = useState("");
    const [employees, setEmployees] = useState<any[]>([]);
    const [allTasks, setAllTasks] = useState<any[]>([]);
    const [allClients, setAllClients] = useState<any[]>([]);
    const [allJobs, setAllJobs] = useState<any[]>([]);

    // Client filters (for client role)
    const [clientJobs, setClientJobs] = useState<any[]>([]);

    useEffect(() => {
        detectUserRole();
    }, []);

    useEffect(() => {
        if (userRole === 'employee') {
            fetchMyTasks();
            fetchTimeEntries();
        } else if (userRole === 'admin') {
            fetchEmployees();
            fetchAllTasks();
            fetchAllClients();
            fetchAllJobs();
            fetchTimeEntries();
            fetchTaskTimeTotals();
        } else if (userRole === 'client') {
            fetchClientJobs();
            fetchProcessTimeGroups();
        }
    }, [userRole]);

    // Update job filter when client filter changes
    useEffect(() => {
        if (filterClient === 'all') {
            fetchAllJobs();
        } else {
            // Fetch jobs for selected client
            fetch(`/api/jobs?client_id=${filterClient}&limit=1000`)
                .then(res => res.json())
                .then(data => {
                    if (data.success) {
                        setAllJobs(data.data || []);
                    }
                })
                .catch(err => console.error('Error fetching jobs for client:', err));
        }
        // Reset job filter if client changes
        if (filterClient !== 'all') {
            setFilterJob('all');
        }
    }, [filterClient]);

    // Timer effect
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (activeTimer) {
            interval = setInterval(() => {
                const start = new Date(activeTimer.start_time).getTime();
                const now = Date.now();
                setElapsedTime(Math.floor((now - start) / 1000));
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [activeTimer]);

    const detectUserRole = () => {
        // Admin always sees all data - no role switching needed
        setUserRole('admin');
    };

    const fetchEmployees = async () => {
        try {
            const response = await fetch('/api/employees?status=active');
            const data = await response.json();
            if (data.success) setEmployees(data.data);
        } catch (error) {
            console.error('Error fetching employees:', error);
        }
    };

    const fetchAllTasks = async () => {
        try {
            const response = await fetch('/api/tasks');
            const data = await response.json();
            if (data.success) setAllTasks(data.data);
        } catch (error) {
            console.error('Error fetching tasks:', error);
        }
    };

    const fetchAllClients = async () => {
        try {
            const response = await fetch('/api/clients');
            const data = await response.json();
            if (data.success) setAllClients(data.data || []);
        } catch (error) {
            console.error('Error fetching clients:', error);
        }
    };

    const fetchAllJobs = async () => {
        try {
            const response = await fetch('/api/jobs?limit=1000');
            const data = await response.json();
            if (data.success) setAllJobs(data.data || []);
        } catch (error) {
            console.error('Error fetching jobs:', error);
        }
    };

    const fetchClientJobs = async () => {
        try {
            // Admin sees all jobs - no client filter needed
            const response = await fetch('/api/jobs');
            const data = await response.json();
            if (data.success) setClientJobs(data.data);
        } catch (error) {
            console.error('Error fetching client jobs:', error);
        }
    };

    const fetchProcessTimeGroups = async () => {
        setLoading(true);
        try {
            // Admin sees all time entries - no client filter needed
            const params = new URLSearchParams();
            if (filterJob && filterJob !== 'all') params.append('job_id', filterJob);

            const response = await fetch(`/api/time-entries/by-process?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                setProcessTimeGroups(data.data);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch process time data",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchTaskTimeTotals = () => {
        // Calculate totals from time entries
        const taskMap = new Map<string, TaskTimeTotal>();

        timeEntries.forEach(entry => {
            if (!entry.end_time) return; // Skip running timers

            const taskId = entry.task_assignment?.task?.id;
            if (!taskId) return;

            if (!taskMap.has(taskId)) {
                taskMap.set(taskId, {
                    task_id: taskId,
                    task_name: entry.task_assignment.task.task_name,
                    total_minutes: 0,
                    session_count: 0,
                    job_name: entry.task_assignment.task.job.job_name,
                    client_name: entry.task_assignment.task.job.client.company_name,
                });
            }

            const taskTotal = taskMap.get(taskId)!;
            taskTotal.total_minutes += entry.duration_minutes || 0;
            taskTotal.session_count += 1;
        });

        setTaskTimeTotals(Array.from(taskMap.values()));
    };

    const fetchTimeEntries = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filterEmployee && filterEmployee !== 'all') params.append('employee_id', filterEmployee);
            if (filterTask && filterTask !== 'all') params.append('task_id', filterTask);
            if (filterDateFrom) params.append('date_from', filterDateFrom);
            if (filterDateTo) {
                // Add time to end of day for proper date range filtering
                const endDate = new Date(filterDateTo);
                endDate.setHours(23, 59, 59, 999);
                params.append('date_to', endDate.toISOString());
            } else {
                params.append('date_to', filterDateTo);
            }

            const response = await fetch(`/api/time-entries?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                let filteredData = data.data || [];
                
                // Filter by client if selected
                if (filterClient && filterClient !== 'all' && filteredData.length > 0) {
                    filteredData = filteredData.filter((entry: TimeEntry) => 
                        entry.task_assignment?.task?.job?.client?.id === filterClient
                    );
                }
                
                // Filter by job if selected
                if (filterJob && filterJob !== 'all' && filteredData.length > 0) {
                    filteredData = filteredData.filter((entry: TimeEntry) => 
                        entry.task_assignment?.task?.job?.id === filterJob
                    );
                }
                
                setTimeEntries(filteredData);
                // Check for active timer (employees only)
                if (userRole === 'employee') {
                    const active = filteredData.find((entry: TimeEntry) => !entry.end_time);
                    if (active) {
                        setActiveTimer(active);
                        setSelectedTask(active.task_assignment.task.id);
                    }
                }
                // Calculate task totals for admin
                if (userRole === 'admin') {
                    fetchTaskTimeTotals();
                }
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch time entries",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchMyTasks = async () => {
        try {
            const response = await fetch('/api/tasks');
            const data = await response.json();
            if (data.success) {
                setMyTasks(data.data);
            }
        } catch (error) {
            console.error('Error fetching tasks:', error);
        }
    };

    const startTimer = async () => {
        if (!selectedTask) {
            toast({
                title: "Error",
                description: "Please select a task first",
                variant: "destructive",
            });
            return;
        }

        try {
            const task = myTasks.find(t => t.id === selectedTask);
            if (!task || !task.task_assignments || task.task_assignments.length === 0) {
                toast({
                    title: "Error",
                    description: "No assignment found for this task",
                    variant: "destructive",
                });
                return;
            }

            const response = await fetch('/api/time-entries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    task_assignment_id: task.task_assignments[0].id,
                    employee_id: task.task_assignments[0].assigned_to,
                    start_time: new Date().toISOString(),
                    notes: timerNotes,
                }),
            });

            const data = await response.json();

            if (data.success) {
                setActiveTimer(data.data);
                setElapsedTime(0);
                toast({
                    title: "Timer Started",
                    description: "Time tracking has begun",
                });
                fetchTimeEntries();
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to start timer",
                variant: "destructive",
            });
        }
    };

    const stopTimer = async () => {
        if (!activeTimer) return;

        try {
            const response = await fetch(`/api/time-entries/${activeTimer.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    end_time: new Date().toISOString(),
                }),
            });

            const data = await response.json();

            if (data.success) {
                setActiveTimer(null);
                setElapsedTime(0);
                setTimerNotes("");
                // Don't clear selectedTask - allow resuming same task
                toast({
                    title: "Timer Stopped",
                    description: `Logged ${formatDuration(data.data.duration_minutes)}`,
                });
                fetchTimeEntries();
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to stop timer",
                variant: "destructive",
            });
        }
    };

    const deleteEntry = async (id: string) => {
        try {
            const response = await fetch(`/api/time-entries/${id}`, {
                method: 'DELETE',
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: "Success",
                    description: "Time entry deleted",
                });
                fetchTimeEntries();
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to delete entry",
                variant: "destructive",
            });
        }
    };

    const formatTime = (seconds: number) => {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const formatDuration = (minutes?: number) => {
        if (!minutes) return '0h 0m';
        const hours = Math.floor(minutes / 60);
        const mins = Math.floor(minutes % 60);
        return `${hours}h ${mins}m`;
    };

    const getTotalHours = () => {
        if (userRole === 'client') {
            const total = processTimeGroups.reduce((sum, group) => sum + group.total_minutes, 0);
            return formatDuration(total);
        }
        const total = timeEntries
            .filter(entry => entry.duration_minutes)
            .reduce((sum, entry) => sum + (entry.duration_minutes || 0), 0);
        return formatDuration(total);
    };

    const getTaskSessions = (taskId: string) => {
        return timeEntries.filter(entry =>
            entry.task_assignment?.task?.id === taskId
        );
    };

    const isEmployee = userRole === 'employee';
    const isAdmin = userRole === 'admin';
    const isClient = userRole === 'client';

    return (
        <div className="p-8 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Time Tracking</h1>
                    <p className="text-muted-foreground">
                        {isEmployee && "Track time spent on your tasks - start/stop as many times as needed"}
                        {isAdmin && "View all employee time entries and totals"}
                        {isClient && "View time spent by process on your projects"}
                    </p>
                </div>
                <Badge variant="outline" className="text-lg px-4 py-2">
                    <Clock className="mr-2 h-4 w-4" />
                    Total: {getTotalHours()}
                </Badge>
            </div>

            {/* Admin Filters */}
            {isAdmin && (
                <Card className="border-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <BarChart3 className="h-5 w-5" />
                            Filters & Reporting
                        </CardTitle>
                        <CardDescription>Filter time entries by employee, task, or date range to analyze who did what and when</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label className="font-semibold">Employee</Label>
                                <Select value={filterEmployee} onValueChange={(value) => {
                                    setFilterEmployee(value);
                                    fetchTimeEntries();
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All employees" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All employees</SelectItem>
                                        {employees.map((emp) => (
                                            <SelectItem key={emp.id} value={emp.id}>
                                                {emp.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="font-semibold">Client</Label>
                                <Select value={filterClient} onValueChange={(value) => {
                                    setFilterClient(value);
                                    setFilterJob('all'); // Reset job filter when client changes
                                    fetchTimeEntries();
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All clients" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All clients</SelectItem>
                                        {allClients.map((client) => (
                                            <SelectItem key={client.id} value={client.id}>
                                                {client.company_name || client.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="font-semibold">Job</Label>
                                <Select 
                                    value={filterJob} 
                                    onValueChange={(value) => {
                                        setFilterJob(value);
                                        fetchTimeEntries();
                                    }}
                                    disabled={filterClient === 'all' ? false : false}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="All jobs" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All jobs</SelectItem>
                                        {(filterClient && filterClient !== 'all' 
                                            ? allJobs.filter(job => job.client_id === filterClient)
                                            : allJobs
                                        ).map((job) => (
                                            <SelectItem key={job.id} value={job.id}>
                                                {job.job_name} {job.job_number ? `(${job.job_number})` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="font-semibold">Task</Label>
                                <Select value={filterTask} onValueChange={(value) => {
                                    setFilterTask(value);
                                    fetchTimeEntries();
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All tasks" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All tasks</SelectItem>
                                        {allTasks.map((task) => (
                                            <SelectItem key={task.id} value={task.id}>
                                                {task.task_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="font-semibold">From Date</Label>
                                <Input
                                    type="date"
                                    value={filterDateFrom}
                                    onChange={(e) => {
                                        setFilterDateFrom(e.target.value);
                                        fetchTimeEntries();
                                    }}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="font-semibold">To Date</Label>
                                <Input
                                    type="date"
                                    value={filterDateTo}
                                    onChange={(e) => {
                                        setFilterDateTo(e.target.value);
                                        fetchTimeEntries();
                                    }}
                                />
                            </div>
                        </div>
                        {/* Quick Date Filters */}
                        <div className="mt-4 pt-4 border-t flex flex-wrap gap-2">
                            <span className="text-sm text-muted-foreground self-center">Quick filters:</span>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    const today = new Date();
                                    setFilterDateFrom(today.toISOString().split('T')[0]);
                                    setFilterDateTo(today.toISOString().split('T')[0]);
                                    fetchTimeEntries();
                                }}
                            >
                                Today
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    const today = new Date();
                                    const weekAgo = new Date(today);
                                    weekAgo.setDate(today.getDate() - 7);
                                    setFilterDateFrom(weekAgo.toISOString().split('T')[0]);
                                    setFilterDateTo(today.toISOString().split('T')[0]);
                                    fetchTimeEntries();
                                }}
                            >
                                This Week
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    const today = new Date();
                                    const monthAgo = new Date(today);
                                    monthAgo.setMonth(today.getMonth() - 1);
                                    setFilterDateFrom(monthAgo.toISOString().split('T')[0]);
                                    setFilterDateTo(today.toISOString().split('T')[0]);
                                    fetchTimeEntries();
                                }}
                            >
                                This Month
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setFilterEmployee('all');
                                    setFilterClient('all');
                                    setFilterJob('all');
                                    setFilterTask('all');
                                    setFilterDateFrom('');
                                    setFilterDateTo('');
                                    fetchTimeEntries();
                                }}
                            >
                                Clear All
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Client Filters */}
            {isClient && (
                <Card>
                    <CardHeader>
                        <CardTitle>Filters</CardTitle>
                        <CardDescription>Filter by job</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2 max-w-xs">
                            <Label>Job</Label>
                            <Select value={filterJob} onValueChange={(value) => {
                                setFilterJob(value);
                                fetchProcessTimeGroups();
                            }}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All jobs" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All jobs</SelectItem>
                                    {clientJobs.map((job) => (
                                        <SelectItem key={job.id} value={job.id}>
                                            {job.job_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Timer Card - Employees Only */}
            {isEmployee && (
                <Card>
                    <CardHeader>
                        <CardTitle>Timer</CardTitle>
                        <CardDescription>
                            {activeTimer
                                ? "Timer is running - you can stop and resume later"
                                : "Start tracking time on a task - you can start/stop multiple times"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {activeTimer ? (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-medium">{activeTimer.task_assignment?.task?.task_name}</p>
                                        <p className="text-sm text-muted-foreground">
                                            {activeTimer.task_assignment?.task?.job?.client?.company_name} - {activeTimer.task_assignment?.task?.job?.job_name}
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Session started: {new Date(activeTimer.start_time).toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-3xl font-bold font-mono">{formatTime(elapsedTime)}</p>
                                        <p className="text-sm text-muted-foreground">Current session</p>
                                    </div>
                                </div>
                                <Button onClick={stopTimer} variant="destructive" className="w-full">
                                    <Square className="mr-2 h-4 w-4" />
                                    Stop Timer (Can Resume Later)
                                </Button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Select Task</Label>
                                    <Select value={selectedTask} onValueChange={setSelectedTask}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Choose a task to track" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {myTasks.map((task) => (
                                                <SelectItem key={task.id} value={task.id}>
                                                    {task.task_name} - {task.job?.job_name}
                                                    {task.status === 'completed' && ' (Completed)'}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label>Notes (Optional)</Label>
                                    <Textarea
                                        value={timerNotes}
                                        onChange={(e) => setTimerNotes(e.target.value)}
                                        placeholder="What are you working on?"
                                        rows={2}
                                    />
                                </div>

                                <Button onClick={startTimer} className="w-full" disabled={!selectedTask}>
                                    <Play className="mr-2 h-4 w-4" />
                                    {selectedTask && getTaskSessions(selectedTask).length > 0
                                        ? 'Resume Timer (Continue Task)'
                                        : 'Start Timer'}
                                </Button>

                                {selectedTask && getTaskSessions(selectedTask).length > 0 && (
                                    <p className="text-sm text-muted-foreground text-center">
                                        You have {getTaskSessions(selectedTask).length} previous session(s) on this task
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* View-Only Message for Admin/Client */}
            {(isAdmin || isClient) && (
                <Card className="border-blue-200 bg-blue-50">
                    <CardContent className="pt-6">
                        <div className="flex items-center gap-2 text-blue-700">
                            <Eye className="h-5 w-5" />
                            <p className="font-medium">
                                {isAdmin && "You are viewing time entries as an Admin. Only employees can track time."}
                                {isClient && "You are viewing time spent on your projects by process. Only employees track time."}
                            </p>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Admin Tabs View */}
            {isAdmin && (
                <Tabs defaultValue="logs" className="space-y-4">
                    <TabsList>
                        <TabsTrigger value="logs">
                            <Calendar className="mr-2 h-4 w-4" />
                            Time Logs
                        </TabsTrigger>
                        <TabsTrigger value="totals">
                            <BarChart3 className="mr-2 h-4 w-4" />
                            Task Totals
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="logs">
                        <Card>
                            <CardHeader>
                                <CardTitle>All Time Entries</CardTitle>
                                <CardDescription>Individual time sessions with dates</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : timeEntries.length === 0 ? (
                                    <div className="text-center py-12">
                                        <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                        <p className="text-muted-foreground">No time entries yet</p>
                                    </div>
                                ) : (
                                    <div className="rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Employee</TableHead>
                                                    <TableHead>Task</TableHead>
                                                    <TableHead>Client / Job</TableHead>
                                                    <TableHead>Date</TableHead>
                                                    <TableHead>Start Time</TableHead>
                                                    <TableHead>End Time</TableHead>
                                                    <TableHead>Duration</TableHead>
                                                    <TableHead>Notes</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {timeEntries
                                                    .filter(entry => !filterTask || filterTask === 'all' || entry.task_assignment?.task?.id === filterTask)
                                                    .map((entry) => (
                                                        <TableRow key={entry.id}>
                                                            <TableCell className="font-medium">
                                                                {entry.employee?.full_name}
                                                            </TableCell>
                                                            <TableCell className="font-medium">
                                                                {entry.task_assignment?.task?.task_name}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="text-sm">
                                                                    <div>{entry.task_assignment?.task?.job?.client?.company_name}</div>
                                                                    <div className="text-muted-foreground">{entry.task_assignment?.task?.job?.job_name}</div>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                {new Date(entry.start_time).toLocaleDateString()}
                                                            </TableCell>
                                                            <TableCell className="text-sm">
                                                                {new Date(entry.start_time).toLocaleTimeString()}
                                                            </TableCell>
                                                            <TableCell className="text-sm">
                                                                {entry.end_time ? new Date(entry.end_time).toLocaleTimeString() : '-'}
                                                            </TableCell>
                                                            <TableCell>
                                                                {entry.end_time ? (
                                                                    <Badge variant="outline">{formatDuration(entry.duration_minutes)}</Badge>
                                                                ) : (
                                                                    <Badge>Running</Badge>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-xs truncate">
                                                                {entry.notes || '-'}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="totals">
                        <Card>
                            <CardHeader>
                                <CardTitle>Total Time by Task</CardTitle>
                                <CardDescription>Aggregated time across all sessions</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {taskTimeTotals.length === 0 ? (
                                    <div className="text-center py-12">
                                        <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                        <p className="text-muted-foreground">No completed time entries yet</p>
                                    </div>
                                ) : (
                                    <div className="rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Task</TableHead>
                                                    <TableHead>Client / Job</TableHead>
                                                    <TableHead>Total Time</TableHead>
                                                    <TableHead>Sessions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {taskTimeTotals.map((taskTotal) => (
                                                    <TableRow key={taskTotal.task_id}>
                                                        <TableCell className="font-medium">{taskTotal.task_name}</TableCell>
                                                        <TableCell>
                                                            <div className="text-sm">
                                                                <div>{taskTotal.client_name}</div>
                                                                <div className="text-muted-foreground">{taskTotal.job_name}</div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant="secondary" className="text-base">
                                                                {formatDuration(taskTotal.total_minutes)}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="text-muted-foreground">
                                                            {taskTotal.session_count} {taskTotal.session_count === 1 ? 'session' : 'sessions'}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            )}

            {/* Client View - Time by Process */}
            {isClient && (
                <Card>
                    <CardHeader>
                        <CardTitle>Time by Process</CardTitle>
                        <CardDescription>Time spent on each process across your jobs</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : processTimeGroups.length === 0 ? (
                            <div className="text-center py-12">
                                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                <p className="text-muted-foreground">No time logged yet</p>
                            </div>
                        ) : (
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Process</TableHead>
                                            <TableHead>Jobs</TableHead>
                                            <TableHead>Total Time</TableHead>
                                            <TableHead>Entries</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {processTimeGroups.map((group) => (
                                            <TableRow key={group.process_id}>
                                                <TableCell className="font-medium">{group.process_name}</TableCell>
                                                <TableCell>
                                                    <div className="flex flex-wrap gap-1">
                                                        {group.jobs.map((job, idx) => (
                                                            <Badge key={idx} variant="outline" className="text-xs">
                                                                {job}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">{group.total_hours}h</Badge>
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    {group.entry_count} {group.entry_count === 1 ? 'entry' : 'entries'}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Employee View - My Time Entries */}
            {isEmployee && (
                <Card>
                    <CardHeader>
                        <CardTitle>My Time Entries</CardTitle>
                        <CardDescription>All your time sessions - multiple sessions per task are tracked separately</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : timeEntries.length === 0 ? (
                            <div className="text-center py-12">
                                <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                <p className="text-muted-foreground">No time entries yet</p>
                                <p className="text-sm text-muted-foreground">Start a timer to begin tracking</p>
                            </div>
                        ) : (
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Task</TableHead>
                                            <TableHead>Client / Job</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Start</TableHead>
                                            <TableHead>End</TableHead>
                                            <TableHead>Duration</TableHead>
                                            <TableHead>Notes</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {timeEntries.map((entry) => (
                                            <TableRow key={entry.id}>
                                                <TableCell className="font-medium">
                                                    {entry.task_assignment?.task?.task_name}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-sm">
                                                        <div>{entry.task_assignment?.task?.job?.client?.company_name}</div>
                                                        <div className="text-muted-foreground">{entry.task_assignment?.task?.job?.job_name}</div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    {new Date(entry.start_time).toLocaleDateString()}
                                                </TableCell>
                                                <TableCell className="text-sm">
                                                    {new Date(entry.start_time).toLocaleTimeString()}
                                                </TableCell>
                                                <TableCell className="text-sm">
                                                    {entry.end_time ? new Date(entry.end_time).toLocaleTimeString() : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    {entry.end_time ? (
                                                        <Badge variant="outline">{formatDuration(entry.duration_minutes)}</Badge>
                                                    ) : (
                                                        <Badge>Running</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="max-w-xs truncate">
                                                    {entry.notes || '-'}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {entry.end_time && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => deleteEntry(entry.id)}
                                                        >
                                                            <Trash2 className="h-4 w-4 text-red-500" />
                                                        </Button>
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
            )}
        </div>
    );
}
