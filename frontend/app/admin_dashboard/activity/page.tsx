"use client";

import { useEffect, useState } from "react";
import { ActivityLogList } from "@/components/activity/ActivityLogList";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ActivityLogsPage() {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [offset, setOffset] = useState(0);
    const [filters, setFilters] = useState({
        entity_type: "all",
        action: "all",
        user_type: "all",
    });

    const limit = 20;

    const fetchLogs = async (loadMore = false) => {
        setLoading(true);
        try {
            const currentOffset = loadMore ? offset : 0;
            const params = new URLSearchParams({
                limit: limit.toString(),
                offset: currentOffset.toString(),
            });

            if (filters.entity_type && filters.entity_type !== "all") params.append("entity_type", filters.entity_type);
            if (filters.action && filters.action !== "all") params.append("action", filters.action);
            if (filters.user_type && filters.user_type !== "all") params.append("user_type", filters.user_type);

            const response = await fetch(`/api/activity-logs?${params}`);
            if (!response.ok) {
                throw new Error(`API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            if (data.success) {
                if (loadMore) {
                    setLogs([...logs, ...data.data]);
                } else {
                    setLogs(data.data);
                }
                setTotal(data.total);
                setOffset(currentOffset + data.data.length);
            }
        } catch (error) {
            console.error("Error fetching activity logs:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setOffset(0);
        fetchLogs(false);
    }, [filters]);

    const handleLoadMore = () => {
        fetchLogs(true);
    };

    const handleFilterChange = (key: string, value: string) => {
        setFilters({ ...filters, [key]: value });
    };

    const hasMore = offset < total;

    return (
        <div className="container max-w-4xl py-8 space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Activity Logs</h1>
                <p className="text-muted-foreground mt-2">
                    View all system activities and changes
                </p>
            </div>

            {/* Filters */}
            <Card>
                <CardHeader>
                    <CardTitle>Filters</CardTitle>
                    <CardDescription>Filter activity logs by type, action, or user</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                        <Label>Entity Type</Label>
                        <Select
                            value={filters.entity_type}
                            onValueChange={(value) => handleFilterChange("entity_type", value)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All types" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All types</SelectItem>
                                <SelectItem value="task">Tasks</SelectItem>
                                <SelectItem value="job">Jobs</SelectItem>
                                <SelectItem value="job_process">Job Processes</SelectItem>
                                <SelectItem value="client">Clients</SelectItem>
                                <SelectItem value="employee">Employees</SelectItem>
                                <SelectItem value="file">Files</SelectItem>
                                <SelectItem value="comment">Comments</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Action</Label>
                        <Select
                            value={filters.action}
                            onValueChange={(value) => handleFilterChange("action", value)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All actions" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All actions</SelectItem>
                                <SelectItem value="created">Created</SelectItem>
                                <SelectItem value="updated">Updated</SelectItem>
                                <SelectItem value="deleted">Deleted</SelectItem>
                                <SelectItem value="commented">Commented</SelectItem>
                                <SelectItem value="uploaded">Uploaded</SelectItem>
                                <SelectItem value="started_timer">Started Timer</SelectItem>
                                <SelectItem value="stopped_timer">Stopped Timer</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>User Type</Label>
                        <Select
                            value={filters.user_type}
                            onValueChange={(value) => handleFilterChange("user_type", value)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="All users" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All users</SelectItem>
                                <SelectItem value="admin">Admins</SelectItem>
                                <SelectItem value="employee">Employees</SelectItem>
                                <SelectItem value="client">Clients</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Results */}
            <div>
                <p className="text-sm text-muted-foreground mb-4">
                    Showing {logs.length} of {total} activities
                </p>
                <ActivityLogList
                    logs={logs}
                    loading={loading}
                    hasMore={hasMore}
                    onLoadMore={handleLoadMore}
                />
            </div>
        </div>
    );
}
