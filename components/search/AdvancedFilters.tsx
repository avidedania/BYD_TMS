"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Filter, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface FilterOptions {
    status?: string;
    priority?: string;
    client_id?: string;
    job_id?: string;
    assigned_to?: string;
    due_date_from?: string;
    due_date_to?: string;
}

interface AdvancedFiltersProps {
    onFilterChange: (filters: FilterOptions) => void;
    type: 'tasks' | 'jobs';
    clients?: any[];
    jobs?: any[];
    employees?: any[];
}

export function AdvancedFilters({ onFilterChange, type, clients = [], jobs = [], employees = [] }: AdvancedFiltersProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [filters, setFilters] = useState<FilterOptions>({});

    const handleFilterChange = (key: keyof FilterOptions, value: string) => {
        const newFilters = { ...filters, [key]: value || undefined };
        setFilters(newFilters);
        onFilterChange(newFilters);
    };

    const handleClearFilters = () => {
        setFilters({});
        onFilterChange({});
    };

    const activeFilterCount = Object.values(filters).filter(v => v).length;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsOpen(!isOpen)}
                    className="gap-2"
                >
                    <Filter className="h-4 w-4" />
                    Filters
                    {activeFilterCount > 0 && (
                        <Badge variant="secondary" className="ml-1">
                            {activeFilterCount}
                        </Badge>
                    )}
                </Button>
                {activeFilterCount > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleClearFilters}
                        className="gap-2"
                    >
                        <X className="h-4 w-4" />
                        Clear all
                    </Button>
                )}
            </div>

            {isOpen && (
                <Card>
                    <CardHeader>
                        <CardTitle>Advanced Filters</CardTitle>
                        <CardDescription>Refine your search results</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Status Filter */}
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select
                                value={filters.status || ""}
                                onValueChange={(value) => handleFilterChange("status", value)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="">All statuses</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="on_hold">On Hold</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Task-specific filters */}
                        {type === 'tasks' && (
                            <>
                                {/* Assigned To Filter */}
                                {employees.length > 0 && (
                                    <div className="space-y-2">
                                        <Label>Assigned To</Label>
                                        <Select
                                            value={filters.assigned_to || ""}
                                            onValueChange={(value) => handleFilterChange("assigned_to", value)}
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="All employees" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="">All employees</SelectItem>
                                                {employees.map((emp: any) => (
                                                    <SelectItem key={emp.id} value={emp.id}>
                                                        {emp.full_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                {/* Due Date Range */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Due Date From</Label>
                                        <Input
                                            type="date"
                                            value={filters.due_date_from || ""}
                                            onChange={(e) => handleFilterChange("due_date_from", e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Due Date To</Label>
                                        <Input
                                            type="date"
                                            value={filters.due_date_to || ""}
                                            onChange={(e) => handleFilterChange("due_date_to", e.target.value)}
                                        />
                                    </div>
                                </div>

                                {/* Job Filter */}
                                {jobs.length > 0 && (
                                    <div className="space-y-2">
                                        <Label>Job</Label>
                                        <Select
                                            value={filters.job_id || ""}
                                            onValueChange={(value) => handleFilterChange("job_id", value)}
                                        >
                                            <SelectTrigger>
                                                <SelectValue placeholder="All jobs" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="">All jobs</SelectItem>
                                                {jobs.map((job: any) => (
                                                    <SelectItem key={job.id} value={job.id}>
                                                        {job.job_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                            </>
                        )}

                        {/* Client Filter (for both tasks and jobs) */}
                        {clients.length > 0 && (
                            <div className="space-y-2">
                                <Label>Client</Label>
                                <Select
                                    value={filters.client_id || ""}
                                    onValueChange={(value) => handleFilterChange("client_id", value)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="All clients" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="">All clients</SelectItem>
                                        {clients.map((client: any) => (
                                            <SelectItem key={client.id} value={client.id}>
                                                {client.full_name} {client.company_name && `(${client.company_name})`}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
