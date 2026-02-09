"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AddEditTaskDialog } from "@/components/tasks/AddEditTaskDialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import { Pencil, Trash2, Plus, Search, Loader2, CheckSquare } from "lucide-react";
import { ExportButton } from "@/components/export/ExportButton";
import { TaskDetailsDialog } from "@/components/tasks/TaskDetailsDialog";

interface Task {
    id: string;
    task_name: string;
    job: { job_name: string };
    status: string;
    due_date?: string;
    created_at: string;
    task_assignments?: Array<{
        employee: { full_name: string };
    }>;
}

const statusColors: Record<string, string> = {
    pending: "secondary",
    in_progress: "default",
    completed: "outline",
    blocked: "destructive",
};

export default function TasksPage() {
    const { toast } = useToast();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<any>(null);

    const fetchTasks = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.append("search", search);
            if (statusFilter !== "all") params.append("status", statusFilter);

            const response = await fetch(`/api/tasks?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                setTasks(data.data);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch tasks",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTasks();
    }, [search, statusFilter]);

    const handleDelete = async (taskId: string) => {
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error);
            }

            toast({
                title: "Success",
                description: "Task deleted successfully",
            });

            fetchTasks();
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to delete task",
                variant: "destructive",
            });
        }
    };

    return (
        <div className="p-8 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Tasks</h1>
                    <p className="text-muted-foreground">Manage tasks and assignments</p>
                </div>
                <div className="flex gap-2">
                    <ExportButton data={tasks} entityType="tasks" />
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Task
                    </Button>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Task List</CardTitle>
                    <CardDescription>Search and filter tasks</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex gap-4 mb-6">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by task name..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-10"
                            />
                        </div>

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="blocked">Blocked</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="text-center py-12">
                            <CheckSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                            <p className="text-muted-foreground">No tasks found</p>
                            <Button variant="outline" className="mt-4" onClick={() => setIsAddDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Create First Task
                            </Button>
                        </div>
                    ) : (
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Task Name</TableHead>
                                        <TableHead>Job</TableHead>
                                        <TableHead>Assigned To</TableHead>
                                        <TableHead>Priority</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Due Date</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tasks.map((task) => (
                                        <TableRow
                                            key={task.id}
                                            className="cursor-pointer hover:bg-muted/50 transition-colors"
                                            onClick={(e) => {
                                                // Don't open details if clicking action buttons
                                                if ((e.target as HTMLElement).closest('button')) return;
                                                setSelectedTask(task);
                                                setIsDetailsOpen(true);
                                            }}
                                        >
                                            <TableCell className="font-medium">{task.task_name}</TableCell>
                                            <TableCell>{task.job?.job_name || "-"}</TableCell>
                                            <TableCell>
                                                {task.task_assignments && task.task_assignments.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {task.task_assignments.map((assignment, idx) => (
                                                            <Badge key={idx} variant="outline" className="text-xs">
                                                                {assignment.employee.full_name}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground">Unassigned</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {(task as any).priority && (
                                                    <Badge
                                                        variant={
                                                            (task as any).priority === 'high' ? 'destructive' :
                                                                (task as any).priority === 'medium' ? 'default' :
                                                                    'outline'
                                                        }
                                                    >
                                                        {(task as any).priority}
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={statusColors[task.status] as any}>
                                                    {task.status.replace("_", " ")}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>{task.due_date ? new Date(task.due_date).toLocaleDateString() : "-"}</TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => {
                                                            setSelectedTask(task);
                                                            setIsEditDialogOpen(true);
                                                        }}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => {
                                                            setSelectedTask(task);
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

            <AddEditTaskDialog
                open={isAddDialogOpen}
                onClose={() => setIsAddDialogOpen(false)}
                onSuccess={fetchTasks}
            />

            <AddEditTaskDialog
                open={isEditDialogOpen}
                onClose={() => {
                    setIsEditDialogOpen(false);
                    setSelectedTask(null);
                }}
                task={selectedTask}
                onSuccess={fetchTasks}
            />

            <DeleteConfirmDialog
                open={isDeleteDialogOpen}
                onClose={() => {
                    setIsDeleteDialogOpen(false);
                    setSelectedTask(null);
                }}
                onConfirm={() => selectedTask && handleDelete(selectedTask.id)}
                title="Delete Task?"
                message="Are you sure you want to delete this task? This action cannot be undone."
                itemName={selectedTask?.task_name}
            />

            <TaskDetailsDialog
                open={isDetailsOpen}
                onClose={() => setIsDetailsOpen(false)}
                task={selectedTask}
            />
        </div>
    );
}
