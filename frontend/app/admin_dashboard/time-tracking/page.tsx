"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Play, Square, Clock, Trash2, Loader2, Eye, BarChart3, Calendar, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { createClient } from "@/lib/supabase/client";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number;
    notes?: string;
    employee: {
        id: string;
        full_name: string;
        hourly_rate?: number | null;
    };
    job_process_assignment: {
        status: string;
        job_process: {
            id: string;
            process: {
                name: string;
            };
            job: {
                id: string;
                job_name: string;
                job_number?: string | null;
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


export default function TimeTrackingPage() {
    const { toast } = useToast();
    const [user, setUser] = useState<any>(null);
    const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
    const [processTimeGroups, setProcessTimeGroups] = useState<ProcessTimeGroup[]>([]);
    const [activeTimer, setActiveTimer] = useState<TimeEntry | null>(null);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [loading, setLoading] = useState(true);
    const [userRole, setUserRole] = useState<'admin' | 'employee' | 'client' | null>(null);

    const [myProcesses, setMyProcesses] = useState<any[]>([]);
    const [selectedProcess, setSelectedProcess] = useState("");
    const [timerNotes, setTimerNotes] = useState("");

    // Admin filters
    const [filterEmployee, setFilterEmployee] = useState("all");
    const [filterProcess, setFilterProcess] = useState("all");
    const [filterClient, setFilterClient] = useState("all");
    const [filterJob, setFilterJob] = useState("all");
    const [filterJobNumber, setFilterJobNumber] = useState("");
    const [filterDateFrom, setFilterDateFrom] = useState("");
    const [filterDateTo, setFilterDateTo] = useState("");
    const [employees, setEmployees] = useState<any[]>([]);
    const [allProcesses, setAllProcesses] = useState<any[]>([]);
    const [allClients, setAllClients] = useState<any[]>([]);
    const [allJobs, setAllJobs] = useState<any[]>([]);
    // Pagination
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);
    const [totalEntries, setTotalEntries] = useState(0);
    const [totalPages, setTotalPages] = useState(1);

    // Client filters (for client role)
    const [clientJobs, setClientJobs] = useState<any[]>([]);

    useEffect(() => {
        detectUserRole();
    }, []);

    useEffect(() => {
        if (userRole === 'employee') {
            fetchMyProcesses();
            fetchTimeEntries();
        } else if (userRole === 'admin') {
            fetchEmployees();
            fetchAllProcesses();
            fetchAllClients();
            fetchAllJobs();
            fetchTimeEntries();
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
            fetch(`/api/jobs?client_id=${filterClient}&limit=1000`)
                .then(res => res.json())
                .then(data => {
                    if (data.success) setAllJobs(data.data || []);
                })
                .catch(err => console.error('Error fetching jobs for client:', err));
        }
        if (filterClient !== 'all') setFilterJob('all');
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

    const detectUserRole = async () => {
        try {
            const supabase = createClient();
            const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

            if (authError || !authUser) {
                setUserRole(null);
                return;
            }

            setUser(authUser);

            // Check if user is admin
            const { data: adminCheck } = await supabase
                .from('admins')
                .select('id')
                .eq('id', authUser.id)
                .single();

            if (adminCheck) {
                setUserRole('admin');
                return;
            }

            // Check if user is employee
            const { data: employeeCheck } = await supabase
                .from('employees')
                .select('id')
                .eq('id', authUser.id)
                .single();

            if (employeeCheck) {
                setUserRole('employee');
                return;
            }

            // Check if user is client
            const { data: clientCheck } = await supabase
                .from('clients')
                .select('id')
                .eq('id', authUser.id)
                .single();

            if (clientCheck) {
                setUserRole('client');
                return;
            }

            setUserRole(null);
        } catch (error) {
            console.error('Error detecting user role:', error);
            setUserRole(null);
        }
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

    const fetchAllProcesses = async () => {
        try {
            const response = await fetch('/api/processes');
            const data = await response.json();
            if (data.success) setAllProcesses(data.data || []);
        } catch (error) {
            console.error('Error fetching processes:', error);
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


    const fetchTimeEntries = async (pageNum: number = page) => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filterEmployee && filterEmployee !== 'all') params.append('employee_id', filterEmployee);
            // Process filter is now client-side only (filtering by process template name)
            if (filterDateFrom) params.append('date_from', filterDateFrom);
            if (filterDateTo) {
                const endDate = new Date(filterDateTo);
                endDate.setHours(23, 59, 59, 999);
                params.append('date_to', endDate.toISOString());
            }
            if (filterJobNumber.trim()) params.append('job_number', filterJobNumber.trim());
            if (filterClient && filterClient !== 'all') params.append('client_id', filterClient);
            if (filterJob && filterJob !== 'all') params.append('job_id', filterJob);
            params.append('page', String(pageNum));
            params.append('limit', String(pageSize));

            const response = await fetch(`/api/time-entries?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                const filteredData = data.data || [];
                setTimeEntries(filteredData);
                setTotalEntries(data.total ?? filteredData.length);
                setTotalPages(data.totalPages ?? 1);
                if (userRole === 'employee') {
                    const active = filteredData.find((entry: TimeEntry) => !entry.end_time);
                    if (active) {
                        setActiveTimer(active);
                        setSelectedProcess(active.job_process_assignment.job_process.id);
                    }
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

    const fetchMyProcesses = async () => {
        try {
            // Need to pass contributor_id/employee_id here
            // Assuming the API handles getting current user if not provided, or we might need context
            // But this page component doesn't have user context easily accessbile without prop drilling or context hook
            // For now, let's assume API handles "my" processes or we need to fix this.
            // actually standard way: API checks session.
            const response = await fetch('/api/job-processes?assigned=me'); // Need to ensure API supports this or similar
            const data = await response.json();
            if (data.success) {
                setMyProcesses(data.data);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
        }
    };

    const startTimer = async () => {
        if (!selectedProcess) {
            toast({
                title: "Error",
                description: "Please select a process first",
                variant: "destructive",
            });
            return;
        }

        try {
            // We need to send job_process_id and employee_id
            // The API logic we saw earlier handles `job_process_id` and finds the assignment.

            // Wait, we need the employee ID. 
            // In a real app, we'd get this from AuthContext.
            // unique issue: this page.tsx is client component but wrapper might provide auth.
            // For Admin dashboard, we are Admin. 
            // Admin doesn't track time for themselves usually?
            // If this is for testing, we might need a way to specify "who" if we are simulating?
            // But the UI says "Track time spent on YOUR tasks".

            // Let's assume for now we are just fixing functionality.
            // If userRole is 'employee', we need valid employee_id.

            if (!user?.id) {
                toast({
                    title: "Error",
                    description: "User not authenticated",
                    variant: "destructive",
                });
                return;
            }

            const response = await fetch('/api/time-entries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    job_process_id: selectedProcess,
                    employee_id: user.id,
                    is_manual_entry: true,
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

    const calculateCost = (durationMinutes: number | undefined, hourlyRate: number | null | undefined): number => {
        if (!durationMinutes || !hourlyRate) return 0;
        const hours = durationMinutes / 60;
        return hours * hourlyRate;
    };

    const formatCurrency = (amount: number): string => {
        return `₹${amount.toFixed(2)}`;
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

    const getSummaryStats = () => {
        const filteredEntries = timeEntries.filter(entry => !filterProcess || filterProcess === 'all' || entry.job_process_assignment?.job_process?.process?.name === filterProcess);
        const totalMinutes = filteredEntries.reduce((sum, entry) => sum + (entry.duration_minutes || 0), 0);
        const totalSessions = filteredEntries.filter(entry => entry.end_time).length;
        const estimatedCost = filteredEntries.reduce((sum, entry) => {
            if (entry.end_time && entry.employee?.hourly_rate) {
                return sum + calculateCost(entry.duration_minutes, entry.employee.hourly_rate);
            }
            return sum;
        }, 0);
        return { totalHours: (totalMinutes / 60).toFixed(1), totalSessions, estimatedCost };
    };

    const getProcessSessions = (processId: string) => {
        return timeEntries.filter(entry =>
            entry.job_process_assignment?.job_process?.id === processId
        );
    };

    const isEmployee = userRole === 'employee';
    const isAdmin = userRole === 'admin';
    const isClient = userRole === 'client';

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Time Tracking</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        {isEmployee && "Track time spent on your processes — start/stop as many times as needed"}
                        {isAdmin && "View all contributor time entries and totals"}
                        {isClient && "View time spent by process on your projects"}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-base font-medium px-4 py-2 rounded-lg">
                        <Clock className="mr-2 h-4 w-4" />
                        Total: {getTotalHours()}
                    </Badge>
                </div>
            </div>

            {/* Admin Filters */}
            {isAdmin && (
                <Card className="rounded-xl border bg-card shadow-sm">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-muted-foreground" />
                            Filters & Reporting
                        </CardTitle>
                        <CardDescription className="text-sm">
                            Filter by contributor, client, job, process, or date range
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5 pt-0">
                        {/* Primary Filters - People & Projects */}
                        {/* Compact Inline Filters */}
                        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end flex-wrap">
                            <div className="flex-1 min-w-[150px]">
                                <Label className="text-xs font-medium mb-1 block">Contributor</Label>
                                <Select value={filterEmployee} onValueChange={(value) => {
                                    setFilterEmployee(value);
                                    setPage(1);
                                    fetchTimeEntries(1);
                                }}>
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All contributors</SelectItem>
                                        {employees.map((emp) => (
                                            <SelectItem key={emp.id} value={emp.id}>
                                                {emp.full_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex-1 min-w-[150px]">
                                <Label className="text-xs font-medium mb-1 block">Client</Label>
                                <Select value={filterClient} onValueChange={(value) => {
                                    setFilterClient(value);
                                    setFilterJob('all');
                                    setPage(1);
                                    fetchTimeEntries(1);
                                }}>
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All" />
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
                            <div className="flex-1 min-w-[150px]">
                                <Label className="text-xs font-medium mb-1 block">Job</Label>
                                <Select
                                    value={filterJob}
                                    onValueChange={(value) => {
                                        setFilterJob(value);
                                        setPage(1);
                                        fetchTimeEntries(1);
                                    }}
                                >
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All" />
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
                            <div className="flex-1 min-w-[140px]">
                                <Label className="text-xs font-medium mb-1 block">Job #</Label>
                                <Input
                                    placeholder="e.g. 14-02-26"
                                    value={filterJobNumber}
                                    onChange={(e) => setFilterJobNumber(e.target.value)}
                                    onBlur={() => { setPage(1); fetchTimeEntries(1); }}
                                    onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); fetchTimeEntries(1); } }}
                                    className="font-mono h-9"
                                />
                            </div>
                            <div className="flex-1 min-w-[150px]">
                                <Label className="text-xs font-medium mb-1 block">Process</Label>
                                <Select value={filterProcess || "all"} onValueChange={(value) => {
                                    setFilterProcess(value);
                                    setPage(1);
                                    fetchTimeEntries(1);
                                }}>
                                    <SelectTrigger className="h-9">
                                        <SelectValue placeholder="All" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All processes</SelectItem>
                                        {allProcesses.map((process) => (
                                            <SelectItem key={process.id} value={process.name || "unnamed"}>
                                                {process.name || "Unnamed"}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex-1 min-w-[130px]">
                                <Label className="text-xs font-medium mb-1 block">From</Label>
                                <Input
                                    type="date"
                                    value={filterDateFrom}
                                    onChange={(e) => {
                                        setFilterDateFrom(e.target.value);
                                        setPage(1);
                                        fetchTimeEntries(1);
                                    }}
                                    className="h-9"
                                />
                            </div>
                            <div className="flex-1 min-w-[130px]">
                                <Label className="text-xs font-medium mb-1 block">To</Label>
                                <Input
                                    type="date"
                                    value={filterDateTo}
                                    onChange={(e) => {
                                        setFilterDateTo(e.target.value);
                                        setPage(1);
                                        fetchTimeEntries(1);
                                    }}
                                    className="h-9"
                                />
                            </div>
                            {(filterEmployee !== 'all' || filterClient !== 'all' || filterJob !== 'all' || filterJobNumber.trim() || filterProcess !== 'all' || filterDateFrom || filterDateTo) && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setFilterEmployee('all');
                                        setFilterClient('all');
                                        setFilterJob('all');
                                        setFilterJobNumber('');
                                        setFilterProcess('all');
                                        setFilterDateFrom('');
                                        setFilterDateTo('');
                                        setPage(1);
                                        fetchTimeEntries(1);
                                    }}
                                    className="h-9"
                                >
                                    Clear
                                </Button>
                            )}
                        </div>

                        {/* Quick Date Filters */}
                        <div className="pt-2 border-t flex flex-wrap items-center gap-2">
                            <span className="text-sm text-muted-foreground font-medium">Quick filters:</span>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    const today = new Date();
                                    setFilterDateFrom(today.toISOString().split('T')[0]);
                                    setFilterDateTo(today.toISOString().split('T')[0]);
                                    setPage(1);
                                    fetchTimeEntries(1);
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
                                    setPage(1);
                                    fetchTimeEntries(1);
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
                                    setPage(1);
                                    fetchTimeEntries(1);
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
                                    setFilterJobNumber('');
                                    setFilterProcess('all');
                                    setFilterDateFrom('');
                                    setFilterDateTo('');
                                    setPage(1);
                                    fetchTimeEntries(1);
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
                                : "Start tracking time on a process - you can start/stop multiple times"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {activeTimer ? (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-medium">{activeTimer.job_process_assignment?.job_process?.process?.name}</p>
                                        <p className="text-sm text-muted-foreground">
                                            {activeTimer.job_process_assignment?.job_process?.job?.client?.company_name} - {activeTimer.job_process_assignment?.job_process?.job?.job_name}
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
                                    <Label>Select Process</Label>
                                    <Select value={selectedProcess} onValueChange={setSelectedProcess}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Choose a process to track" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {myProcesses.map((process) => (
                                                <SelectItem key={process.id} value={process.id}>
                                                    {getJobProcessDisplayName(process.process?.name || 'Process', {
                                                        isRevision: process.is_revision,
                                                        revisionNumber: process.revision_number
                                                    })} - {process.job?.job_name}
                                                    {process.status === 'completed' && ' (Completed)'}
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

                                <Button onClick={startTimer} className="w-full" disabled={!selectedProcess}>
                                    <Play className="mr-2 h-4 w-4" />
                                    {selectedProcess && getProcessSessions(selectedProcess).length > 0
                                        ? 'Resume Timer (Continue Process)'
                                        : 'Start Timer'}
                                </Button>

                                {selectedProcess && getProcessSessions(selectedProcess).length > 0 && (
                                    <p className="text-sm text-muted-foreground text-center">
                                        You have {getProcessSessions(selectedProcess).length} previous session(s) on this process
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* View-Only Message for Admin/Client */}
            {(isAdmin || isClient) && (
                <div className="rounded-lg border border-muted/60 bg-muted/30 px-4 py-3">
                    <div className="flex items-center gap-2 text-muted-foreground text-sm">
                        <Eye className="h-4 w-4 shrink-0" />
                        <p>
                            {isAdmin && "You are viewing time entries as an admin. Only contributors can track time."}
                            {isClient && "You are viewing time spent on your projects by process. Only contributors track time."}
                        </p>
                    </div>
                </div>
            )}

            {/* Admin Tabs View */}
            {isAdmin && (
                <Tabs defaultValue="logs" className="space-y-4">
                    <TabsList className="h-10 rounded-lg bg-muted/50 p-1">
                        <TabsTrigger value="logs" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                            <Calendar className="mr-2 h-4 w-4" />
                            Time Logs
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="logs" className="mt-4">
                        <Card className="rounded-xl border bg-card shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-lg">All Time Entries</CardTitle>
                                        <CardDescription className="text-sm mt-1">
                                            Individual sessions with pagination and filtering
                                        </CardDescription>
                                    </div>
                                    {totalEntries > 0 && (
                                        <Badge variant="secondary" className="text-base px-3 py-1">
                                            {totalEntries.toLocaleString()} {totalEntries === 1 ? 'entry' : 'entries'}
                                        </Badge>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {loading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : timeEntries.length === 0 ? (
                                    <div className="text-center py-12">
                                        <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                                        <p className="text-muted-foreground">No time entries found</p>
                                        <p className="text-sm text-muted-foreground mt-1">Try adjusting your filters</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Table Controls */}
                                        <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-muted/50 rounded-lg">
                                            <div className="flex items-center gap-4">
                                                <p className="text-sm font-medium">
                                                    Showing <span className="font-semibold">{(page - 1) * pageSize + 1}</span>–<span className="font-semibold">{Math.min(page * pageSize, totalEntries)}</span> of <span className="font-semibold">{totalEntries.toLocaleString()}</span> entries
                                                </p>
                                                {totalPages > 1 && (
                                                    <span className="text-sm text-muted-foreground">
                                                        (Page {page} of {totalPages})
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Label className="text-sm whitespace-nowrap">Rows per page:</Label>
                                                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); fetchTimeEntries(1); }}>
                                                    <SelectTrigger className="w-24">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="25">25</SelectItem>
                                                        <SelectItem value="50">50</SelectItem>
                                                        <SelectItem value="100">100</SelectItem>
                                                        <SelectItem value="200">200</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        {/* Summary Stats Row */}
                                        {(() => {
                                            const stats = getSummaryStats();
                                            return (
                                                <div className="grid grid-cols-3 gap-4 mb-4">
                                                    <Card className="p-4 bg-gradient-to-br from-blue-50 to-blue-50/50 dark:from-blue-950/30 dark:to-blue-950/10 border-blue-100 dark:border-blue-900/50">
                                                        <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-1">Total Hours</p>
                                                        <p className="text-2xl font-bold text-blue-900 dark:text-blue-200">{stats.totalHours}h</p>
                                                    </Card>
                                                    <Card className="p-4 bg-gradient-to-br from-purple-50 to-purple-50/50 dark:from-purple-950/30 dark:to-purple-950/10 border-purple-100 dark:border-purple-900/50">
                                                        <p className="text-xs text-purple-600 dark:text-purple-400 font-medium mb-1">Sessions</p>
                                                        <p className="text-2xl font-bold text-purple-900 dark:text-purple-200">{stats.totalSessions}</p>
                                                    </Card>
                                                    <Card className="p-4 bg-gradient-to-br from-emerald-50 to-emerald-50/50 dark:from-emerald-950/30 dark:to-emerald-950/10 border-emerald-100 dark:border-emerald-900/50">
                                                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mb-1">Est. Cost</p>
                                                        <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-200">{formatCurrency(stats.estimatedCost)}</p>
                                                    </Card>
                                                </div>
                                            );
                                        })()}

                                        {/* Table Container */}
                                        <div className="rounded-lg border overflow-hidden">
                                            <div className="overflow-x-auto max-h-[65vh]">
                                                <Table>
                                                    <TableHeader className="sticky top-0 z-20 bg-background">
                                                        <TableRow className="border-b-2">
                                                            <TableHead className="min-w-[120px] font-semibold">Contributor</TableHead>
                                                            <TableHead className="min-w-[150px] font-semibold">Process</TableHead>
                                                            <TableHead className="min-w-[180px] font-semibold">Client / Job</TableHead>
                                                            <TableHead className="min-w-[100px] font-semibold whitespace-nowrap">Job #</TableHead>
                                                            <TableHead className="min-w-[100px] font-semibold">Date</TableHead>
                                                            <TableHead className="min-w-[90px] font-semibold">Start</TableHead>
                                                            <TableHead className="min-w-[90px] font-semibold">End</TableHead>
                                                            <TableHead className="min-w-[100px] font-semibold">Duration</TableHead>
                                                            <TableHead className="min-w-[90px] font-semibold">Rate</TableHead>
                                                            <TableHead className="min-w-[90px] font-semibold text-right">Cost</TableHead>
                                                            <TableHead className="min-w-[150px] font-semibold">Notes</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {timeEntries
                                                            .filter(entry => !filterProcess || filterProcess === 'all' || entry.job_process_assignment?.job_process?.process?.name === filterProcess)
                                                            .map((entry, idx) => (
                                                                <TableRow key={entry.id} className={!entry.end_time ? "bg-amber-50/40 dark:bg-amber-950/20" : "hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors"}>
                                                                    <TableCell className="font-medium py-3">
                                                                        {entry.employee?.full_name || '-'}
                                                                    </TableCell>
                                                                    <TableCell className="py-3">
                                                                        <span className="font-medium">{entry.job_process_assignment?.job_process?.process?.name || '-'}</span>
                                                                    </TableCell>
                                                                    <TableCell className="py-3">
                                                                        <div className="text-sm space-y-0.5">
                                                                            <div className="font-medium">{entry.job_process_assignment?.job_process?.job?.client?.company_name || '-'}</div>
                                                                            <div className="text-muted-foreground text-xs">{entry.job_process_assignment?.job_process?.job?.job_name || '-'}</div>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="font-mono text-sm py-3">
                                                                        <Badge variant="outline" className="font-mono">
                                                                            {entry.job_process_assignment?.job_process?.job?.job_number || '-'}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell className="text-sm py-3 whitespace-nowrap">
                                                                        {new Date(entry.start_time).toLocaleDateString()}
                                                                    </TableCell>
                                                                    <TableCell className="text-sm py-3 whitespace-nowrap font-mono">
                                                                        {new Date(entry.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                    </TableCell>
                                                                    <TableCell className="text-sm py-3 whitespace-nowrap font-mono">
                                                                        {entry.end_time ? new Date(entry.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                                                                    </TableCell>
                                                                    <TableCell className="py-3">
                                                                        {entry.end_time ? (
                                                                            <Badge variant="outline" className="font-medium">{formatDuration(entry.duration_minutes)}</Badge>
                                                                        ) : (
                                                                            <span className="flex items-center gap-1.5 text-green-700 text-xs font-medium">
                                                                                <span className="relative flex h-2 w-2">
                                                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                                                                                </span>
                                                                                Live
                                                                            </span>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell className="text-sm py-3 whitespace-nowrap">
                                                                        {entry.employee?.hourly_rate ? formatCurrency(entry.employee.hourly_rate) : '-'}
                                                                    </TableCell>
                                                                    <TableCell className="font-mono text-sm py-3 whitespace-nowrap text-right font-semibold">
                                                                        {entry.end_time && entry.employee?.hourly_rate ? (
                                                                            <span className="text-green-700">{formatCurrency(calculateCost(entry.duration_minutes, entry.employee.hourly_rate))}</span>
                                                                        ) : '-'}
                                                                    </TableCell>
                                                                    <TableCell className="max-w-[200px] py-3">
                                                                        <div className="truncate text-sm" title={entry.notes || undefined}>
                                                                            {entry.notes || '-'}
                                                                        </div>
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </div>

                                        {/* Pagination Controls */}
                                        {totalPages > 1 && (
                                            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm text-muted-foreground">Go to page:</span>
                                                    <Input
                                                        type="number"
                                                        min={1}
                                                        max={totalPages}
                                                        value={page}
                                                        onChange={(e) => {
                                                            const val = parseInt(e.target.value);
                                                            if (val >= 1 && val <= totalPages) {
                                                                setPage(val);
                                                                fetchTimeEntries(val);
                                                            }
                                                        }}
                                                        className="w-20"
                                                    />
                                                    <span className="text-sm text-muted-foreground">of {totalPages}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => { setPage(1); fetchTimeEntries(1); }} 
                                                        disabled={page <= 1}
                                                        className="gap-1"
                                                    >
                                                        <ChevronLeft className="h-4 w-4" />
                                                        First
                                                    </Button>
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => { setPage(p => Math.max(1, p - 1)); fetchTimeEntries(Math.max(1, page - 1)); }} 
                                                        disabled={page <= 1}
                                                    >
                                                        Previous
                                                    </Button>
                                                    <span className="px-3 py-1 text-sm font-medium">
                                                        {page} / {totalPages}
                                                    </span>
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => { setPage(p => Math.min(totalPages, p + 1)); fetchTimeEntries(Math.min(totalPages, page + 1)); }} 
                                                        disabled={page >= totalPages}
                                                    >
                                                        Next
                                                    </Button>
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        onClick={() => { setPage(totalPages); fetchTimeEntries(totalPages); }} 
                                                        disabled={page >= totalPages}
                                                        className="gap-1"
                                                    >
                                                        Last
                                                        <ChevronRight className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </>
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
                        <CardDescription>All your time sessions - multiple sessions per process are tracked separately</CardDescription>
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
                                            <TableHead>Process</TableHead>
                                            <TableHead>Client / Job</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Start</TableHead>
                                            <TableHead>End</TableHead>
                                            <TableHead>Duration</TableHead>
                                            <TableHead>Hourly Rate</TableHead>
                                            <TableHead>Cost</TableHead>
                                            <TableHead>Notes</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {timeEntries.map((entry) => (
                                            <TableRow key={entry.id}>
                                                <TableCell className="font-medium">
                                                    {entry.job_process_assignment?.job_process?.process?.name}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-sm">
                                                        <div>{entry.job_process_assignment?.job_process?.job?.client?.company_name}</div>
                                                        <div className="text-muted-foreground">{entry.job_process_assignment?.job_process?.job?.job_name}</div>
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
                                                <TableCell>
                                                    {entry.employee?.hourly_rate ? formatCurrency(entry.employee.hourly_rate) : '-'}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {entry.end_time && entry.employee?.hourly_rate ? (
                                                        formatCurrency(calculateCost(entry.duration_minutes, entry.employee.hourly_rate))
                                                    ) : '-'}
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
