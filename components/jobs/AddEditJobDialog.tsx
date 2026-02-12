"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { CommentSection } from "@/components/comments/CommentSection";
import { AttachmentSection } from "@/components/attachments/AttachmentSection";

interface Job {
    id: string;
    job_name: string;
    job_number?: string;
    description?: string;
    client_id: string;
    start_date?: string;
    end_date?: string;
    status: string;
    brand?: string;
    medium?: string;
    size?: string;
    quantity?: number;
    priority?: string;
}

interface AddEditJobDialogProps {
    open: boolean;
    onClose: () => void;
    job?: Job | null;
    onSuccess: () => void;
}

export function AddEditJobDialog({
    open,
    onClose,
    job,
    onSuccess,
}: AddEditJobDialogProps) {
    const { toast } = useToast();
    const isEdit = !!job;

    const [clients, setClients] = useState<any[]>([]);
    const [processes, setProcesses] = useState<any[]>([]);
    const [selectedProcesses, setSelectedProcesses] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        job_name: job?.job_name || "",
        description: job?.description || "",
        client_id: job?.client_id || "",
        start_date: job?.start_date || "",
        end_date: job?.end_date || "",
        status: job?.status || "active",
        brand: job?.brand || "",
        medium: job?.medium || "",
        size: job?.size || "",
        quantity: job?.quantity || "",
        priority: job?.priority || "medium",
    });

    useEffect(() => {
        if (open) {
            fetchClients();
            fetchProcesses();
        }
    }, [open]);

    const fetchClients = async () => {
        try {
            const response = await fetch('/api/clients?status=active');
            const data = await response.json();
            if (data.success) {
                setClients(data.data);
            }
        } catch (error) {
            console.error('Error fetching clients:', error);
        }
    };

    const fetchProcesses = async () => {
        try {
            const response = await fetch('/api/processes');
            const data = await response.json();
            if (data.success) {
                setProcesses(data.data);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
        }
    };

    const handleProcessToggle = (processId: string) => {
        if (selectedProcesses.includes(processId)) {
            setSelectedProcesses(selectedProcesses.filter(id => id !== processId));
        } else {
            setSelectedProcesses([...selectedProcesses, processId]);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const url = isEdit ? `/api/jobs/${job.id}` : "/api/jobs";
            const method = isEdit ? "PUT" : "POST";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    process_ids: selectedProcesses, // Send selected processes
                }),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to save job");
            }

            toast({
                title: "Success",
                description: `Job ${isEdit ? "updated" : "created"} successfully`,
            });
            onSuccess();
            handleClose();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({
            job_name: "",
            description: "",
            client_id: "",
            start_date: "",
            end_date: "",
            status: "active",
            brand: "",
            medium: "",
            size: "",
            quantity: "",
            priority: "medium",
        });
        setError("");
        onClose();
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit Job" : "Create New Job"}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? "Update job information" : "Fill in the details to create a new job"}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <Alert variant="destructive">
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        {isEdit && job?.job_number && (
                            <div className="col-span-2 space-y-2">
                                <Label htmlFor="job_number">Job Number</Label>
                                <Input
                                    id="job_number"
                                    value={job.job_number}
                                    disabled
                                    className="bg-muted"
                                />
                            </div>
                        )}
                        <div className="col-span-2 space-y-2">
                            <Label htmlFor="job_name">Job Name *</Label>
                            <Input
                                id="job_name"
                                value={formData.job_name}
                                onChange={(e) => setFormData({ ...formData, job_name: e.target.value })}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="col-span-2 space-y-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                disabled={loading}
                                rows={3}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="client_id">Client *</Label>
                            <Select
                                value={formData.client_id}
                                onValueChange={(value) => setFormData({ ...formData, client_id: value })}
                                disabled={loading}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select client" />
                                </SelectTrigger>
                                <SelectContent>
                                    {clients.map((client) => (
                                        <SelectItem key={client.id} value={client.id}>
                                            {client.company_name} - {client.full_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="status">Status</Label>
                            <Select
                                value={formData.status}
                                onValueChange={(value) => setFormData({ ...formData, status: value })}
                                disabled={loading}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="on_hold">On Hold</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="start_date">Start Date</Label>
                            <Input
                                id="start_date"
                                type="date"
                                value={formData.start_date}
                                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                disabled={loading}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="end_date">End Date</Label>
                            <Input
                                id="end_date"
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                disabled={loading}
                            />
                        </div>

                        {/* New Fields: Brand, Medium, Size, Quantity, Priority */}
                        <div className="space-y-2">
                            <Label htmlFor="brand">Brand</Label>
                            <Input
                                id="brand"
                                value={formData.brand}
                                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                                disabled={loading}
                                placeholder="e.g., Nike, Adidas"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="medium">Medium</Label>
                            <Input
                                id="medium"
                                value={formData.medium}
                                onChange={(e) => setFormData({ ...formData, medium: e.target.value })}
                                disabled={loading}
                                placeholder="e.g., Digital, Print"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="size">Size (Optional)</Label>
                            <Input
                                id="size"
                                value={formData.size}
                                onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                                disabled={loading}
                                placeholder="e.g., A4, 1080x1920, 1920x1080"
                            />
                            <p className="text-xs text-muted-foreground">
                                Dimensions or size specification for deliverables (e.g., poster size, screen resolution, print dimensions)
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="quantity">Quantity (Optional)</Label>
                            <Input
                                id="quantity"
                                type="number"
                                value={formData.quantity}
                                onChange={(e) => setFormData({ ...formData, quantity: e.target.value ? parseInt(e.target.value) : "" })}
                                disabled={loading}
                                placeholder="e.g., 1000"
                                min="1"
                            />
                            <p className="text-xs text-muted-foreground">
                                Number of units or pieces to be produced (e.g., 1000 flyers, 50 posters, 1 video)
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="priority">Priority</Label>
                            <Select
                                value={formData.priority}
                                onValueChange={(value) => setFormData({ ...formData, priority: value })}
                                disabled={loading}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    <SelectItem value="medium">Medium</SelectItem>
                                    <SelectItem value="high">High</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Process Selection - Only for new jobs */}
                        {!isEdit && (
                            <div className="col-span-2 space-y-2">
                                <Label>Select Processes for this Job *</Label>
                                <p className="text-sm text-muted-foreground">
                                    Choose which processes will be part of this job. Tasks can only be created for selected processes.
                                </p>
                                <div className="border rounded-md p-4 max-h-[300px] overflow-y-auto space-y-3">
                                    {processes.map((process) => (
                                        <div key={process.id} className="flex items-start space-x-2">
                                            <input
                                                type="checkbox"
                                                id={`process-${process.id}`}
                                                checked={selectedProcesses.includes(process.id)}
                                                onChange={() => handleProcessToggle(process.id)}
                                                className="mt-1"
                                            />
                                            <label
                                                htmlFor={`process-${process.id}`}
                                                className="text-sm cursor-pointer flex-1"
                                            >
                                                <span className="font-medium">{process.sequence_number}. {process.name}</span>
                                                {process.description && (
                                                    <p className="text-muted-foreground text-xs mt-0.5">{process.description}</p>
                                                )}
                                            </label>
                                        </div>
                                    ))}
                                </div>
                                {selectedProcesses.length > 0 && (
                                    <p className="text-sm text-green-600">
                                        {selectedProcesses.length} process{selectedProcesses.length > 1 ? 'es' : ''} selected
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : isEdit ? "Update" : "Create"}
                        </Button>
                    </DialogFooter>
                </form>

                {/* Comments Section - Only show for existing jobs */}
                {isEdit && job?.id && (
                    <div className="mt-6 pt-6 border-t">
                        <CommentSection jobId={job.id} />
                    </div>
                )}

                {/* Attachments Section - Only show for existing jobs */}
                {isEdit && job?.id && (
                    <div className="mt-6 pt-6 border-t">
                        <AttachmentSection jobId={job.id} />
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
