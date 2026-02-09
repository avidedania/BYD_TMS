"use client";

import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, BarChart3, Clock } from "lucide-react";

interface ProcessTimeGroup {
    process_id: string;
    process_name: string;
    total_minutes: number;
    total_hours: string;
    entry_count: number;
    jobs: string[];
}

export default function ClientTimeReportsPage() {
    const { user, loading: authLoading } = useAuth();
    const [processGroups, setProcessGroups] = useState<ProcessTimeGroup[]>([]);
    const [jobs, setJobs] = useState<any[]>([]);
    const [selectedJob, setSelectedJob] = useState("all");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && user) {
            fetchJobs();
            fetchProcessTimeGroups();
        }
    }, [user, authLoading]);

    const fetchJobs = async () => {
        if (!user) return;

        try {
            const response = await fetch(`/api/jobs?client_id=${user.id}`);
            const data = await response.json();

            if (data.success) {
                setJobs(data.data);
            }
        } catch (error) {
            console.error('Error fetching jobs:', error);
        }
    };

    const fetchProcessTimeGroups = async () => {
        if (!user) return;

        setLoading(true);
        try {
            const params = new URLSearchParams({ client_id: user.id });
            if (selectedJob && selectedJob !== 'all') params.append('job_id', selectedJob);

            const response = await fetch(`/api/time-entries/by-process?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                setProcessGroups(data.data);
            }
        } catch (error) {
            console.error('Error fetching process time data:', error);
        } finally {
            setLoading(false);
        }
    };

    const getTotalHours = () => {
        const total = processGroups.reduce((sum, group) => sum + group.total_minutes, 0);
        const hours = Math.floor(total / 60);
        const mins = Math.floor(total % 60);
        return `${hours}h ${mins}m`;
    };

    return (
        <div className="flex h-screen">
            <ClientSidebar />

            <div className="flex-1 overflow-auto">
                {/* Header */}
                <header className="border-b bg-card sticky top-0 z-10">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h1 className="text-2xl font-bold">Time Reports</h1>
                            <p className="text-sm text-muted-foreground">View time spent by process</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <Badge variant="outline" className="text-lg px-4 py-2">
                                <Clock className="mr-2 h-4 w-4" />
                                Total: {getTotalHours()}
                            </Badge>
                            <ThemeToggle />
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className="p-6 space-y-6">
                    {/* Filters */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Filters</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2 max-w-xs">
                                <Label>Filter by Job</Label>
                                <Select value={selectedJob} onValueChange={(value) => {
                                    setSelectedJob(value);
                                    fetchProcessTimeGroups();
                                }}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="All jobs" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All jobs</SelectItem>
                                        {jobs.map((job) => (
                                            <SelectItem key={job.id} value={job.id}>
                                                {job.job_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Time by Process */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Time by Process</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : processGroups.length === 0 ? (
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
                                            {processGroups.map((group) => (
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
                </main>
            </div>
        </div>
    );
}
