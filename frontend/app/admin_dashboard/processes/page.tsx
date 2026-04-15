"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Settings, Plus, Pencil, Trash2 } from "lucide-react";
import { AddEditProcessDialog } from "@/components/admin/AddEditProcessDialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Process {
    id: string;
    name: string;
    description?: string;
    sequence_number: number;
    is_active: boolean;
}

export default function ProcessesPage() {
    const { toast } = useToast();
    const [processes, setProcesses] = useState<Process[]>([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedProcess, setSelectedProcess] = useState<Process | undefined>(undefined);
    const [deleteId, setDeleteId] = useState<string | null>(null);

    const fetchProcesses = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/processes');
            const data = await response.json();

            if (data.success) {
                setProcesses(data.data);
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch processes",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProcesses();
    }, []);

    const toggleActive = async (process: Process) => {
        try {
            const response = await fetch('/api/processes', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: process.id,
                    is_active: !process.is_active,
                }),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error);
            }

            toast({
                title: "Success",
                description: `Process ${!process.is_active ? 'activated' : 'deactivated'}`,
            });

            fetchProcesses();
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to update process",
                variant: "destructive",
            });
        }
    };

    const handleAddClick = () => {
        setSelectedProcess(undefined);
        setDialogOpen(true);
    };

    const handleEditClick = (process: Process) => {
        setSelectedProcess(process);
        setDialogOpen(true);
    };

    const handleDeleteClick = (id: string) => {
        setDeleteId(id);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;

        try {
            const response = await fetch(`/api/processes?id=${deleteId}`, {
                method: 'DELETE',
            });
            const data = await response.json();

            if (data.success) {
                toast({
                    title: "Success",
                    description: "Process deleted successfully",
                });
                fetchProcesses();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to delete process",
                variant: "destructive",
            });
        } finally {
            setDeleteId(null);
        }
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold">Processes</h1>
                    <p className="text-muted-foreground">Manage workflow processes</p>
                </div>
                <Button onClick={handleAddClick} className="w-full sm:w-auto">
                    <Plus className="mr-2 h-4 w-4" /> Add Process
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Process List</CardTitle>
                    <CardDescription>Manage your task workflow steps</CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : processes.length === 0 ? (
                        <div className="text-center py-12">
                            <Settings className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                            <p className="text-muted-foreground">No processes found</p>
                            <Button variant="link" onClick={handleAddClick}>Create your first process</Button>
                        </div>
                    ) : (
                        <div className="rounded-md border overflow-x-auto">
                            <Table className="min-w-[600px]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[100px]">Order</TableHead>
                                        <TableHead>Process Name</TableHead>
                                        <TableHead>Description</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Active</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {[...processes]
                                        .sort((a, b) => (a.sequence_number || 0) - (b.sequence_number || 0))
                                        .map((process) => (
                                        <TableRow key={process.id}>
                                            <TableCell className="font-medium">{process.sequence_number}</TableCell>
                                            <TableCell className="font-medium">{process.name}</TableCell>
                                            <TableCell className="text-muted-foreground max-w-[300px] truncate" title={process.description}>
                                                {process.description || "-"}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={process.is_active ? "default" : "secondary"}>
                                                    {process.is_active ? "Active" : "Inactive"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Switch
                                                    checked={process.is_active}
                                                    onCheckedChange={() => toggleActive(process)}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button variant="ghost" size="icon" onClick={() => handleEditClick(process)}>
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive/90" onClick={() => handleDeleteClick(process.id)}>
                                                        <Trash2 className="h-4 w-4" />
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

            <AddEditProcessDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                process={selectedProcess}
                onProcessSaved={fetchProcesses}
                nextSequenceNumber={processes.length > 0 ? Math.max(...processes.map(p => p.sequence_number || 0)) + 1 : 1}
            />

            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the process.
                            Tasks associated with this process may lose this association.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

