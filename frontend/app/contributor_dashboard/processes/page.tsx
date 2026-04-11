
"use client";

import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState, useMemo } from "react";
import { Loader2, CheckSquare, Search, Filter, Briefcase, Calendar, Info, Circle, CheckCircle2, Clock, Building2, TicketIcon } from "lucide-react";
import { ProcessDetailsDialog } from "@/components/processes/ProcessDetailsDialog";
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
import { isToday, isYesterday, isSameWeek, isSameMonth, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AssignmentProgressSlider } from "@/components/jobs/AssignmentProgressSlider";
import { ProcessAttachmentsTrigger } from "@/components/processes/ProcessAttachmentsTrigger";
import { getJobProcessDisplayName } from "@/lib/process-display";

export default function ContributorProcessesPage() {
    const { user } = useAuth();
    const [processes, setProcesses] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProcess, setSelectedProcess] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    // Filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [timeFilter, setTimeFilter] = useState("all_time");
    const [clientFilter, setClientFilter] = useState("all");

    useEffect(() => {
        if (user?.id) {
            fetchProcesses();
        }
    }, [user?.id]);

    const fetchProcesses = async () => {
        setLoading(true);
        try {
            const response = await fetch(
                `/api/job-processes?contributor_id=${user?.id}&include_attachment_summary=true`
            );
            const data = await response.json();

            if (data.success) {
                setProcesses(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
            toast.error("Failed to load processes");
        } finally {
            setLoading(false);
        }
    };

    // Realtime Subscription (simplified for now, re-fetch on focus usually better)
    useEffect(() => {
        const supabase = createClient();
        const channel = supabase
            .channel('contributor-processes-realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'job_process_assignments', filter: `contributor_id=eq.${user?.id}` },
                (payload) => {
                    console.log('Realtime update:', payload);
                    fetchProcesses();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);


    const handleRowClick = (process: any) => {
        setSelectedProcess(process);
        setIsDetailsOpen(true);
    };

    // Derive unique client list
    const uniqueClients = useMemo(() => {
        const names = processes
            .map(p => p.job?.client?.company_name)
            .filter(Boolean) as string[];
        return Array.from(new Set(names)).sort();
    }, [processes]);

    // Filter Logic
    const filteredProcesses = processes.filter(process => {
        const myAssignment = process.assignments?.find((a: any) => a.contributor_id === user?.id);
        const assignmentStatus = myAssignment?.status || 'pending';
        const displayName = getJobProcessDisplayName(process.process?.name || '', {
            isRevision: process.is_revision,
            revisionNumber: process.revision_number
        });

        const matchesSearch =
            displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (process.job?.job_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (process.job?.client?.company_name || '').toLowerCase().includes(searchQuery.toLowerCase());

        const matchesStatus = statusFilter === "all" || assignmentStatus === statusFilter;

        const matchesClient = clientFilter === "all" ||
            process.job?.client?.company_name === clientFilter;

        // Time Filter Logic (based on start_date or created_at)
        let matchesTime = true;
        const dateToCheck = process.start_date || process.created_at;
        if (timeFilter !== "all_time" && dateToCheck) {
            const date = parseISO(dateToCheck);
            const now = new Date();

            switch (timeFilter) {
                case "today": matchesTime = isToday(date); break;
                case "yesterday": matchesTime = isYesterday(date); break;
                case "this_week": matchesTime = isSameWeek(date, now); break;
                case "this_month": matchesTime = isSameMonth(date, now); break;
                default: matchesTime = true;
            }
        }

        return matchesSearch && matchesStatus && matchesTime && matchesClient;
    });

    // Grouping Logic by Job
    const groupedProcesses = filteredProcesses.reduce((acc: any, process) => {
        const jobId = process.job?.id;
        if (!acc[jobId]) {
            acc[jobId] = {
                id: jobId,
                jobName: process.job?.job_name,
                jobNumber: process.job?.job_number,
                clientName: process.job?.client?.company_name,
                processes: []
            };
        }
        acc[jobId].processes.push(process);
        return acc;
    }, {});

    const sortedJobGroups = Object.values(groupedProcesses).sort((a: any, b: any) =>
        (a.jobName || '').localeCompare(b.jobName || '')
    );

    return (
        <div className="space-y-6">
            <DashboardHeader
                title="My Processes"
                description="Manage your assigned processes and track progress"
            />

            <div className="space-y-8">
                {/* Filters Bar */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-lg border shadow-sm">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search processes, jobs, or clients..."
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
                                    <SelectValue placeholder="Time" />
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

                        <Select value={clientFilter} onValueChange={setClientFilter}>
                            <SelectTrigger className="w-[160px] h-9">
                                <div className="flex items-center gap-2">
                                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                                    <SelectValue placeholder="Client" />
                                </div>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Clients</SelectItem>
                                {uniqueClients.map(name => (
                                    <SelectItem key={name} value={name}>{name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {(searchQuery || statusFilter !== 'all' || timeFilter !== 'all_time' || clientFilter !== 'all') && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearchQuery("");
                                    setStatusFilter("all");
                                    setTimeFilter("all_time");
                                    setClientFilter("all");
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
                        <p className="text-muted-foreground">Loading your processes...</p>
                    </div>
                ) : sortedJobGroups.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 border-2 border-dashed rounded-xl bg-muted/20">
                        <div className="bg-primary/10 p-4 rounded-full">
                            <TicketIcon className="h-10 w-10 text-primary" />
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold">No processes found</h3>
                            <p className="text-muted-foreground">You don't have any processes matching your filters.</p>
                        </div>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearchQuery("");
                                setStatusFilter("all");
                                setTimeFilter("all_time");
                                setClientFilter("all");
                            }}
                        >
                            Clear All Filters
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-6">
                        {sortedJobGroups.map((jobGroup: any) => (
                            <Card key={jobGroup.id} className="overflow-hidden border shadow-sm hover:shadow-md transition-shadow">
                                <CardContent className="p-6">
                                    {/* Job Header */}
                                    <div className="mb-6 pb-4 border-b">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Building2 className="h-4 w-4 text-primary" />
                                                    <p className="font-bold text-lg">{jobGroup.clientName}</p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                                    <h3 className="font-semibold text-base">{jobGroup.jobName}</h3>
                                                </div>
                                            </div>
                                            {jobGroup.jobNumber && (
                                                <Badge variant="outline" className="font-mono">
                                                    {jobGroup.jobNumber}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    {/* Processes List */}
                                    <div className="space-y-3">
                                        {jobGroup.processes
                                            .sort((a: any, b: any) => (a.process?.sequence_number || 0) - (b.process?.sequence_number || 0))
                                            .map((process: any) => {
                                                const assignment = process.assignments?.find((a: any) => a.contributor_id === user?.id);
                                                // assignment?.progress might be undefined, default to 0
                                                const progress = assignment?.progress || 0;
                                                const status = assignment?.status || 'pending';

                                                return (
                                                    <div
                                                        key={process.id}
                                                        onClick={() => handleRowClick(process)}
                                                        className="group flex flex-col sm:flex-row items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 hover:border-primary/30 transition-all cursor-pointer"
                                                    >
                                                        {/* Status Icon */}
                                                        <div className="flex-shrink-0">
                                                            {status === 'completed' ? (
                                                                <CheckCircle2 className="h-6 w-6 text-green-500" />
                                                            ) : status === 'in_progress' ? (
                                                                <Circle className="h-6 w-6 text-blue-500 fill-blue-100" />
                                                            ) : (
                                                                <Circle className="h-6 w-6 text-muted-foreground" />
                                                            )}
                                                        </div>

                                                        {/* Process Info */}
                                                        <div className="flex-1 min-w-0 w-full text-center sm:text-left">
                                                            <h4 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                                                                {getJobProcessDisplayName(process.process?.name || 'Process', {
                                                                    isRevision: process.is_revision,
                                                                    revisionNumber: process.revision_number
                                                                })}
                                                            </h4>
                                                            {process.due_date && (
                                                                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-muted-foreground mt-1">
                                                                    <Calendar className="h-3 w-3" />
                                                                    <span>Due {new Date(process.due_date).toLocaleDateString()}</span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Progress & Badge */}
                                                        <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto justify-between sm:justify-end">
                                                            <div className="w-32" onClick={(e) => e.stopPropagation()}>
                                                                <AssignmentProgressSlider
                                                                    assignmentId={process.id}
                                                                    initialProgress={progress}
                                                                    onUpdate={fetchProcesses}
                                                                />
                                                            </div>
                                                            <ProcessAttachmentsTrigger
                                                                jobProcessId={process.id}
                                                                hasAttachments={Boolean(process.has_attachments)}
                                                                attachmentCount={process.attachment_count}
                                                            />
                                                            <Badge variant={
                                                                status === 'completed' ? 'default' :
                                                                    status === 'in_progress' ? 'secondary' :
                                                                        'outline'
                                                            }>
                                                                {status.replace(/_/g, ' ')}
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Process Details Dialog */}
            {selectedProcess && (
                <ProcessDetailsDialog
                    open={isDetailsOpen}
                    onClose={() => {
                        setIsDetailsOpen(false);
                        setSelectedProcess(null);
                    }}
                    process={selectedProcess}
                    onUpdate={fetchProcesses}
                />
            )}
        </div>
    );
}
