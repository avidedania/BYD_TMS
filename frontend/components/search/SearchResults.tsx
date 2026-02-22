"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckSquare, Briefcase, User, Calendar, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";

interface SearchResultsProps {
    results: {
        tasks?: any[];
        jobs?: any[];
        clients?: any[];
    };
    query: string;
    loading?: boolean;
}

export function SearchResults({ results, query, loading = false }: SearchResultsProps) {
    const totalResults = (results.tasks?.length || 0) + (results.jobs?.length || 0) + (results.clients?.length || 0);

    if (loading) {
        return (
            <div className="text-center py-12">
                <p className="text-muted-foreground">Searching...</p>
            </div>
        );
    }

    if (!query) {
        return (
            <div className="text-center py-12">
                <p className="text-muted-foreground">Enter a search query to find tasks, jobs, or clients</p>
            </div>
        );
    }

    if (totalResults === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-muted-foreground">No results found for "{query}"</p>
            </div>
        );
    }

    const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
        switch (status) {
            case 'completed': return 'default';
            case 'in_progress': return 'secondary';
            case 'pending': return 'outline';
            case 'on_hold': return 'destructive';
            default: return 'outline';
        }
    };

    const getPriorityBadgeVariant = (priority: string): "default" | "secondary" | "destructive" => {
        switch (priority) {
            case 'high': return 'destructive';
            case 'medium': return 'secondary';
            default: return 'default';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">
                    {totalResults} result{totalResults !== 1 ? 's' : ''} for "{query}"
                </h3>
            </div>

            {/* Tasks Results */}
            {results.tasks && results.tasks.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <CheckSquare className="h-4 w-4" />
                        Tasks ({results.tasks.length})
                    </h4>
                    {results.tasks.map((task: any) => (
                        <Card key={task.id}>
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                    <div className="space-y-1 flex-1">
                                        <CardTitle className="text-base">{task.task_name}</CardTitle>
                                        <CardDescription className="line-clamp-2">
                                            {task.description || 'No description'}
                                        </CardDescription>
                                    </div>
                                    <Link href={`/admin_dashboard/tasks?edit=${task.id}`}>
                                        <Button variant="ghost" size="icon">
                                            <ExternalLink className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                </div>
                            </CardHeader>
                            <CardContent className="flex flex-wrap items-center gap-2">
                                <Badge variant={getStatusBadgeVariant(task.status)}>
                                    {task.status}
                                </Badge>
                                {task.clients && (
                                    <span className="text-xs text-muted-foreground">
                                        Client: {task.clients.full_name}
                                    </span>
                                )}
                                {task.due_date && (
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        <Calendar className="h-3 w-3" />
                                        Due: {format(new Date(task.due_date), 'MMM dd, yyyy')}
                                    </span>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Jobs Results */}
            {results.jobs && results.jobs.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Briefcase className="h-4 w-4" />
                        Jobs ({results.jobs.length})
                    </h4>
                    {results.jobs.map((job: any) => (
                        <Card key={job.id}>
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                    <div className="space-y-1 flex-1">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{job.job_name}</CardTitle>
                                            {job.job_number && (
                                                <Badge variant="outline" className="font-mono text-xs">
                                                    {job.job_number}
                                                </Badge>
                                            )}
                                        </div>
                                        <CardDescription className="line-clamp-2">
                                            {job.description || 'No description'}
                                        </CardDescription>
                                    </div>
                                    <Link href={`/admin_dashboard/jobs?edit=${job.id}`}>
                                        <Button variant="ghost" size="icon">
                                            <ExternalLink className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                </div>
                            </CardHeader>
                            <CardContent className="flex flex-wrap items-center gap-2">
                                <Badge variant={getStatusBadgeVariant(job.status)}>
                                    {job.status}
                                </Badge>
                                {job.clients && (
                                    <span className="text-xs text-muted-foreground">
                                        Client: {job.clients.full_name}
                                    </span>
                                )}
                                {job.start_date && (
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        <Calendar className="h-3 w-3" />
                                        {format(new Date(job.start_date), 'MMM dd')} - {job.end_date ? format(new Date(job.end_date), 'MMM dd, yyyy') : 'Ongoing'}
                                    </span>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* Clients Results */}
            {results.clients && results.clients.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Clients ({results.clients.length})
                    </h4>
                    {results.clients.map((client: any) => (
                        <Card key={client.id}>
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                    <div className="space-y-1 flex-1">
                                        <CardTitle className="text-base">{client.full_name}</CardTitle>
                                        <CardDescription>
                                            {client.email}
                                        </CardDescription>
                                    </div>
                                    <Link href={`/admin_dashboard/clients?edit=${client.id}`}>
                                        <Button variant="ghost" size="icon">
                                            <ExternalLink className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                </div>
                            </CardHeader>
                            {client.company_name && (
                                <CardContent>
                                    <span className="text-xs text-muted-foreground">
                                        Company: {client.company_name}
                                    </span>
                                </CardContent>
                            )}
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
