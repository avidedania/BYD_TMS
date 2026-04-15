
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
import { useAuth } from "@/contexts/AuthContext";
import { useTimeEntriesRealtime } from "@/hooks/use-realtime-subscription";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronDown, ChevronRight, Briefcase, Building2, Calendar, Paperclip, ExternalLink, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface TimeEntry {
    id: string;
    start_time: string;
    end_time?: string;
    duration_minutes?: number; // Calculated on backend or frontend?
    notes?: string;
    attachments?: string[];
    job_process_assignment: {
        job_process: {
            is_revision?: boolean;
            revision_number?: number | null;
            process: {
                name: string;
            };
            job: {
                id: string;
                job_name: string;
                job_number: string;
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
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
    const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
    const [expandedAttachments, setExpandedAttachments] = useState<Set<string>>(new Set());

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
    };    const calculateElapsedTimeMinutes = (startTime: string) => {
        const start = new Date(startTime);
        return (currentTime.getTime() - start.getTime()) / (1000 * 60);
    };

    const toggleJobExpansion = (jobId: string) => {
        setExpandedJobs(prev => {
            const next = new Set(prev);
            if (next.has(jobId)) next.delete(jobId);
            else next.add(jobId);
            return next;
        });
    };

    const toggleNoteExpansion = (entryId: string) => {
        setExpandedNotes(prev => {
            const next = new Set(prev);
            if (next.has(entryId)) next.delete(entryId);
            else next.add(entryId);
            return next;
        });
    };

    const toggleAttachmentExpansion = (entryId: string) => {
        setExpandedAttachments(prev => {
            const next = new Set(prev);
            if (next.has(entryId)) next.delete(entryId);
            else next.add(entryId);
            return next;
        });
    };

    const openAttachment = async (path: string) => {
        const supabase = createClient();
        const { data } = supabase.storage.from('attachments').getPublicUrl(path);
        if (data?.publicUrl) {
            window.open(data.publicUrl, '_blank');
        }
    };


    // Listen for timer stopped events from header
    useEffect(() => {
        const handleTimerStopped = () => {
            fetchTimeEntries();
        };
        window.addEventListener('timer-stopped', handleTimerStopped);
        return () => window.removeEventListener('timer-stopped', handleTimerStopped);
    }, []);

    const filteredEntries = timeEntries.filter(entry => {
        if (!searchQuery) return true;
        
        const search = searchQuery.toLowerCase();
        const processName = entry.job_process_assignment?.job_process?.process?.name?.toLowerCase() || "";
        const jobName = entry.job_process_assignment?.job_process?.job?.job_name?.toLowerCase() || "";
        const jobNumber = entry.job_process_assignment?.job_process?.job?.job_number?.toLowerCase() || "";
        const clientName = entry.job_process_assignment?.job_process?.job?.client?.company_name?.toLowerCase() || "";
        
        return processName.includes(search) || 
               jobName.includes(search) || 
               jobNumber.includes(search) || 
               clientName.includes(search);
    });

    // Grouping logic
    const groupedByJob = filteredEntries.reduce((acc, entry) => {
        const jobId = entry.job_process_assignment?.job_process?.job?.id || "unknown";
        if (!acc[jobId]) {
            acc[jobId] = {
                job: entry.job_process_assignment?.job_process?.job,
                entries: [],
                totalMinutes: 0
            };
        }
        acc[jobId].entries.push(entry);
        
        // Add to total time
        if (entry.end_time) {
            const start = new Date(entry.start_time);
            const end = new Date(entry.end_time);
            acc[jobId].totalMinutes += (end.getTime() - start.getTime()) / (1000 * 60);
        } else {
            // Live timer contribution
            acc[jobId].totalMinutes += calculateElapsedTimeMinutes(entry.start_time);
        }
        
        return acc;
    }, {} as Record<string, { job: any, entries: TimeEntry[], totalMinutes: number }>);

    // Sort jobs by most recent activity
    const sortedJobIds = Object.keys(groupedByJob).sort((a, b) => {
        const latestA = new Date(groupedByJob[a].entries[0].start_time).getTime();
        const latestB = new Date(groupedByJob[b].entries[0].start_time).getTime();
        return latestB - latestA;
    });

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            {/* Actions Bar */}
            <div className="flex items-center justify-end">
                <ManualProcessTimeEntryDialog onEntryAdded={fetchTimeEntries} />
            </div>


            {/* Time Entries Table */}
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <CardTitle>My Time Entries</CardTitle>
                            <CardDescription>Your recent time tracking history</CardDescription>
                        </div>
                        
                        {/* Search and Filter UI */}
                        <div className="flex flex-1 max-w-md items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="search"
                                    placeholder="Search job #, name, client..."
                                    className="pl-9 w-full"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            {searchQuery && (
                                <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    onClick={() => setSearchQuery("")}
                                    className="h-9 px-2 lg:px-3"
                                >
                                    <X className="h-4 w-4 mr-2" />
                                    Clear
                                </Button>
                            )}
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : sortedJobIds.length === 0 ? (
                        <div className="text-center py-12">
                            <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                            <p className="text-muted-foreground">
                                {searchQuery ? "No matching jobs found" : "No time entries yet"}
                            </p>
                            {!searchQuery && (
                                <p className="text-sm text-muted-foreground mt-2">
                                    Start a timer from your processes to begin tracking time
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {sortedJobIds.map((jobId) => {
                                const group = groupedByJob[jobId];
                                const isExpanded = expandedJobs.has(jobId);
                                const hasActive = group.entries.some(e => !e.end_time);

                                return (
                                    <div key={jobId} className="border rounded-lg overflow-hidden transition-all">
                                        {/* Job Header */}
                                        <div 
                                            className={`p-4 cursor-pointer hover:bg-muted/50 flex items-center justify-between gap-4 ${isExpanded ? 'bg-muted/30 border-b' : ''}`}
                                            onClick={() => toggleJobExpansion(jobId)}
                                        >
                                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                                <div className="p-2 bg-primary/10 rounded-full shrink-0">
                                                    <Briefcase className="h-5 w-5 text-primary" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <span className="font-bold text-base truncate">
                                                            {group.job?.job_name || "Unknown Job"}
                                                        </span>
                                                        <Badge variant="secondary" className="font-mono text-[10px] shrink-0">
                                                            #{group.job?.job_number || "N/A"}
                                                        </Badge>
                                                        {hasActive && (
                                                            <Badge variant="default" className="text-[10px] animate-pulse shrink-0">
                                                                Active
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                        <Building2 className="h-3.5 w-3.5" />
                                                        <span className="truncate">{group.job?.client?.company_name || "Unknown Client"}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-6">
                                                <div className="text-right hidden sm:block">
                                                    <div className="text-sm font-semibold">
                                                        {formatDuration(group.totalMinutes)}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                                        Total Logged
                                                    </div>
                                                </div>
                                                {isExpanded ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                                            </div>
                                        </div>

                                        {/* Expanded Logs */}
                                        {isExpanded && (
                                            <div className="bg-muted/10 p-2 sm:p-4">
                                                <div className="overflow-x-auto rounded-md border bg-background">
                                                    <Table>
                                                        <TableHeader className="bg-muted/30">
                                                            <TableRow>
                                                                <TableHead className="w-[40%]">Process</TableHead>
                                                                <TableHead>Start Time</TableHead>
                                                                <TableHead>Duration</TableHead>
                                                                <TableHead className="text-right">Status</TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {group.entries
                                                                .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
                                                                .map((entry) => (
                                                                <TableRow key={entry.id} className="hover:bg-muted/20">
                                                                    <TableCell>
                                                                        <div className="font-medium text-sm">
                                                                            {getJobProcessDisplayName(entry.job_process_assignment?.job_process?.process?.name ?? "Unknown Process", { isRevision: entry.job_process_assignment?.job_process?.is_revision, revisionNumber: entry.job_process_assignment?.job_process?.revision_number })}
                                                                        </div>
                                                                        
                                                                        {/* Wrap and See More for Notes */}
                                                                        {entry.notes && (
                                                                            <div className="mt-2 text-xs text-muted-foreground whitespace-normal break-words max-w-[300px] md:max-w-none">
                                                                                <div className="flex items-start gap-1.5 p-2 bg-muted/30 rounded border border-transparent hover:border-muted-foreground/10 transition-colors">
                                                                                    <FileText className="h-3 w-3 mt-0.5 shrink-0" />
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <p className={`italic ${!expandedNotes.has(entry.id) ? 'line-clamp-2' : ''}`}>
                                                                                            "{entry.notes}"
                                                                                        </p>
                                                                                        {entry.notes.length > 80 && (
                                                                                            <button 
                                                                                                onClick={(e) => { e.stopPropagation(); toggleNoteExpansion(entry.id); }}
                                                                                                className="text-primary hover:underline mt-1 font-medium block"
                                                                                            >
                                                                                                {expandedNotes.has(entry.id) ? "See Less" : "See More"}
                                                                                            </button>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        {/* Attachments with See More */}
                                                                        {entry.attachments && entry.attachments.length > 0 && (
                                                                            <div className="mt-2 flex flex-wrap gap-1.5">
                                                                                {(expandedAttachments.has(entry.id) ? entry.attachments : entry.attachments.slice(0, 3)).map((path, idx) => (
                                                                                    <Button
                                                                                        key={idx}
                                                                                        variant="outline"
                                                                                        size="sm"
                                                                                        className="h-7 text-[10px] px-2 gap-1.5 hover:bg-primary/5 hover:text-primary transition-all max-w-[120px]"
                                                                                        onClick={(e) => { e.stopPropagation(); openAttachment(path); }}
                                                                                    >
                                                                                        <Paperclip className="h-3 w-3 shrink-0" />
                                                                                        <span className="truncate">File {idx + 1}</span>
                                                                                        <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-50" />
                                                                                    </Button>
                                                                                ))}
                                                                                {entry.attachments.length > 3 && (
                                                                                    <Button
                                                                                        variant="ghost"
                                                                                        size="sm"
                                                                                        className="h-7 text-[10px] text-primary hover:bg-transparent px-2"
                                                                                        onClick={(e) => { e.stopPropagation(); toggleAttachmentExpansion(entry.id); }}
                                                                                    >
                                                                                        {expandedAttachments.has(entry.id) ? "Show Less" : `+${entry.attachments.length - 3} more`}
                                                                                    </Button>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell className="text-xs">
                                                                        <div className="flex items-center gap-1.5">
                                                                            <Calendar className="h-3 w-3 text-muted-foreground" />
                                                                            {formatDateTime(entry.start_time)}
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-sm font-mono">
                                                                        {entry.end_time ? (
                                                                            formatDurationFromDates(entry.start_time, entry.end_time)
                                                                        ) : (
                                                                            <span className="text-primary animate-pulse font-semibold">
                                                                                {calculateElapsedTime(entry.start_time)}
                                                                            </span>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell className="text-right">
                                                                        {entry.end_time ? (
                                                                            <Badge variant="outline" className="text-[10px] h-5">Done</Badge>
                                                                        ) : (
                                                                            <Badge variant="default" className="text-[10px] h-5">
                                                                                Active
                                                                            </Badge>
                                                                        )}
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>

        </div>
    );
}
