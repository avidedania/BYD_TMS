"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AddEditEmployeeDialog } from "@/components/employees/AddEditEmployeeDialog";
import { EmployeeDetailsDialog } from "@/components/employees/EmployeeDetailsDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import { Pencil, Trash2, Plus, Search, Loader2 } from "lucide-react";
import { ExportButton } from "@/components/export/ExportButton";
import { cn } from "@/lib/utils";

interface Employee {
    id: string;
    email: string;
    full_name: string;
    phone?: string;
    department: string;
    hourly_rate?: number;
    is_active: boolean;
    created_at: string;
}

const AVATAR_COLORS = [
    "bg-blue-100 text-blue-700",
    "bg-green-100 text-green-700",
    "bg-purple-100 text-purple-700",
    "bg-orange-100 text-orange-700",
    "bg-rose-100 text-rose-700",
    "bg-teal-100 text-teal-700",
];

const getInitials = (name: string) =>
    name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

const getAvatarColor = (name: string) => AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];

export default function EmployeesPage() {
    const { toast } = useToast();

    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [departmentFilter, setDepartmentFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.append("search", search);
            if (departmentFilter !== "all") params.append("department", departmentFilter);

            const response = await fetch(`/api/employees?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                setEmployees(data.data);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch employees",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEmployees();
    }, [search, departmentFilter, statusFilter]);

    const handleDelete = async () => {
        if (!selectedEmployee) return;

        try {
            const response = await fetch(`/api/employees/${selectedEmployee.id}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error);
            }

            toast({
                title: "Success",
                description: "Employee deleted successfully",
            });

            fetchEmployees();
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to delete employee",
                variant: "destructive",
            });
        }
    };

    // Get unique departments for filter
    const departments = Array.from(new Set(employees.map((e) => e.department))).filter(Boolean);

    // Filter employees by status
    const filteredEmployees = employees.filter((e) => {
        if (statusFilter === "all") return true;
        if (statusFilter === "active") return e.is_active;
        if (statusFilter === "inactive") return !e.is_active;
        return true;
    });

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold">Contributors</h1>
                    <p className="text-muted-foreground">Manage your contributor accounts</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <ExportButton data={employees} entityType="employees" />
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Contributor
                    </Button>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Contributor List</CardTitle>
                    <CardDescription>
                        Search and filter contributors
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {/* Filters */}
                    <div className="flex flex-wrap gap-3 sm:gap-4 mb-6">
                        <div className="flex-1 min-w-[200px] relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by name or email..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-10"
                            />
                        </div>

                        <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                            <SelectTrigger className="w-full sm:w-[180px]">
                                <SelectValue placeholder="Department" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Departments</SelectItem>
                                {departments.map((dept) => (
                                    <SelectItem key={dept} value={dept}>
                                        {dept}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-full sm:w-[130px]">
                                <SelectValue placeholder="All Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>

                    </div>

                    {/* Table */}
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredEmployees.length === 0 ? (
                        <div className="text-center py-12">
                            <p className="text-muted-foreground">No contributors found</p>
                            <Button
                                variant="outline"
                                className="mt-4"
                                onClick={() => setIsAddDialogOpen(true)}
                            >
                                <Plus className="mr-2 h-4 w-4" />
                                Add First Contributor
                            </Button>
                        </div>
                    ) : (
                        <div className="rounded-md border overflow-x-auto">
                            <Table className="min-w-[500px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Email</TableHead>
                                        <TableHead>Department</TableHead>
                                        <TableHead>Rate/hr</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredEmployees.map((employee) => (
                                        <TableRow
                                            key={employee.id}
                                            className="cursor-pointer hover:bg-green-50/40 dark:hover:bg-green-950/20 transition-colors"
                                            onClick={() => {
                                                setSelectedEmployee(employee);
                                                setIsDetailsOpen(true);
                                            }}
                                        >
                                            <TableCell className="font-medium">
                                                <div className="flex items-center gap-2">
                                                    <Avatar className="h-8 w-8 shrink-0">
                                                        <AvatarFallback
                                                            className={cn(
                                                                "text-xs font-semibold",
                                                                getAvatarColor(employee.full_name)
                                                            )}
                                                        >
                                                            {getInitials(employee.full_name)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <span>{employee.full_name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>{employee.email}</TableCell>
                                            <TableCell>{employee.department}</TableCell>
                                            <TableCell className="font-mono text-sm">
                                                ₹{employee.hourly_rate ?? "—"}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={employee.is_active ? "default" : "secondary"}
                                                >
                                                    {employee.is_active ? "Active" : "Inactive"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedEmployee(employee);
                                                            setIsEditDialogOpen(true);
                                                        }}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedEmployee(employee);
                                                            setIsDeleteDialogOpen(true);
                                                        }}
                                                    >
                                                        <Trash2 className="h-4 w-4 text-red-500" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Dialogs */}
            <AddEditEmployeeDialog
                open={isAddDialogOpen}
                onClose={() => setIsAddDialogOpen(false)}
                onSuccess={fetchEmployees}
            />

            <AddEditEmployeeDialog
                open={isEditDialogOpen}
                onClose={() => {
                    setIsEditDialogOpen(false);
                    setSelectedEmployee(null);
                }}
                employee={selectedEmployee}
                onSuccess={fetchEmployees}
            />

            <DeleteConfirmDialog
                open={isDeleteDialogOpen}
                onClose={() => {
                    setIsDeleteDialogOpen(false);
                    setSelectedEmployee(null);
                }}
                onConfirm={handleDelete}
                title="Delete Contributor?"
                message="Are you sure you want to delete this contributor? This action cannot be undone."
                itemName={selectedEmployee?.full_name}
            />

            <EmployeeDetailsDialog
                open={isDetailsOpen}
                onClose={() => setIsDetailsOpen(false)}
                employee={selectedEmployee}
            />
        </div>
    );
}
