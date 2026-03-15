"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
import { Loader2 } from "lucide-react";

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

interface Process {
    id: string;
    name: string;
    description?: string;
    sequence_number: number;
    is_active: boolean;
}

interface JobProcess {
    id: string;
    process_lookup_id: string;
    status: string;
    process?: {
        id: string;
        name: string;
        sequence_number: number;
    };
}

interface Contributor {
    id: string;
    full_name: string;
    email?: string;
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
    const [processes, setProcesses] = useState<Process[]>([]);
    const [selectedProcesses, setSelectedProcesses] = useState<string[]>([]);
    const [existingJobProcesses, setExistingJobProcesses] = useState<JobProcess[]>([]);
    const [contributors, setContributors] = useState<Contributor[]>([]);
    const [selectedContributors, setSelectedContributors] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingProcesses, setLoadingProcesses] = useState(false);
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        job_name: "",
        description: "",
        client_id: "",
        start_date: "",
        end_date: "",
        status: "active",
        brand: "",
        medium: "",
        size: "",
        quantity: "" as string | number,
        priority: "medium",
    });

    // Reset form when dialog opens
    useEffect(() => {
        if (open) {
            if (job) {
                setFormData({
                    job_name: job.job_name || "",
                    description: job.description || "",
                    client_id: job.client_id || "",
                    start_date: job.start_date || "",
                    end_date: job.end_date || "",
                    status: job.status || "active",
                    brand: job.brand || "",
                    medium: job.medium || "",
                    size: job.size || "",
                    quantity: job.quantity || "",
                    priority: job.priority || "medium",
                });
            } else {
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
                setSelectedProcesses([]);
                setSelectedContributors([]);
            }
            fetchClients();
            fetchProcesses();
            fetchContributors();
            if (job?.id) {
                fetchJobProcesses(job.id);
            }
        }
    }, [open, job]);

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

    const fetchContributors = async () => {
        try {
            const response = await fetch('/api/employees', { credentials: 'include' });
            const data = await response.json();
            if (data.success) {
                setContributors((data.data || []).filter((e: any) => e.is_active !== false));
            }
        } catch (error) {
            console.error('Error fetching contributors:', error);
        }
    };

    const handleContributorToggle = (contributorId: string) => {
        setSelectedContributors((prev) =>
            prev.includes(contributorId)
                ? prev.filter((id) => id !== contributorId)
                : [...prev, contributorId]
        );
    };

    const fetchJobProcesses = async (jobId: string) => {
        setLoadingProcesses(true);
        try {
            const response = await fetch(`/api/job-processes?job_id=${jobId}`);
            const data = await response.json();
            console.log('Fetched job processes:', data);
            if (data.success) {
                setExistingJobProcesses(data.data || []);
                // Set selected processes from existing job processes
                // Handle both column names: process_lookup_id or process_id
                const processIds = (data.data || []).map((jp: JobProcess) => 
                    jp.process_lookup_id || (jp as any).process_id
                ).filter(Boolean);
                console.log('Setting selected processes:', processIds);
                setSelectedProcesses(processIds);
            }
        } catch (error) {
            console.error('Error fetching job processes:', error);
        } finally {
            setLoadingProcesses(false);
        }
    };

    const handleProcessToggle = (processId: string) => {
        setSelectedProcesses(prev => {
            if (prev.includes(processId)) {
                return prev.filter(id => id !== processId);
            } else {
                return [...prev, processId];
            }
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const url = isEdit ? `/api/jobs/${job.id}` : "/api/jobs";
            const method = isEdit ? "PUT" : "POST";

            const payload = {
                ...formData,
                // Convert empty strings to null for optional fields
                start_date: formData.start_date || null,
                end_date: formData.end_date || null,
                brand: formData.brand || null,
                medium: formData.medium || null,
                size: formData.size || null,
                quantity: formData.quantity === "" ? null : formData.quantity,
                process_ids: selectedProcesses, // Send selected processes
            };
            
            console.log('=== Submitting Job ===');
            console.log('Is Edit:', isEdit);
            console.log('Job ID:', job?.id);
            console.log('URL:', url);
            console.log('Method:', method);
            console.log('Selected processes count:', selectedProcesses.length);
            console.log('Selected process IDs:', selectedProcesses);
            console.log('Full payload:', JSON.stringify(payload, null, 2));

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                credentials: "include",
            });

            const data = await response.json();
            console.log('API response:', data);

            if (!data.success) {
                throw new Error(data.error || "Failed to save job");
            }

            const createdJobId = !isEdit && data.data?.id ? data.data.id : null;

            // When creating a job with contributors selected, assign them to all created job processes
            if (!isEdit && createdJobId && selectedContributors.length > 0 && selectedProcesses.length > 0) {
                try {
                    const jpRes = await fetch(`/api/job-processes?job_id=${createdJobId}`, { credentials: "include" });
                    const jpData = await jpRes.json();
                    const jobProcesses = (jpData.success && jpData.data) ? jpData.data : [];
                    let assigned = 0;
                    for (const jp of jobProcesses) {
                        for (const contributorId of selectedContributors) {
                            const assignRes = await fetch("/api/job-process-assignments", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                credentials: "include",
                                body: JSON.stringify({
                                    job_process_id: jp.id,
                                    contributor_id: contributorId,
                                }),
                            });
                            const assignData = await assignRes.json();
                            if (assignData.success) assigned++;
                        }
                    }
                    toast({
                        title: "Success",
                        description: assigned > 0
                            ? `Job created and ${assigned} assignment(s) created for selected contributors.`
                            : "Job created successfully.",
                    });
                } catch (assignErr: any) {
                    toast({
                        title: "Job created",
                        description: "Assignments could not be created: " + (assignErr.message || "Unknown error"),
                        variant: "destructive",
                    });
                }
            } else {
                toast({
                    title: "Success",
                    description: `Job ${isEdit ? "updated" : "created"} successfully`,
                });
            }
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
        setSelectedProcesses([]);
        setSelectedContributors([]);
        setExistingJobProcesses([]);
        setError("");
        onClose();
    };

    // Check if a process has assignments (can't be removed if it does)
    const processHasAssignments = (processId: string): boolean => {
        const jobProcess = existingJobProcesses.find(jp => jp.process_lookup_id === processId);
        // For now, we'll allow removal. In production, you'd check if there are assignments
        return false;
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit Job" : "Create New Job"}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? "Update job information and manage processes" : "Fill in the details to create a new job"}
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
                                disabled={loading || isEdit}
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
                            {isEdit && (
                                <p className="text-xs text-muted-foreground">Client cannot be changed after job creation</p>
                            )}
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
                                placeholder="e.g., A4, 1080x1920"
                            />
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

                        {/* Process Selection - Show for both create and edit */}
                        <div className="col-span-2 space-y-2">
                            <Label>
                                {isEdit ? "Job Processes" : "Select Processes for this Job *"}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {isEdit 
                                    ? "Manage which processes are part of this job. You can add new processes or remove unused ones."
                                    : "Choose which processes will be part of this job."}
                            </p>
                            
                            {loadingProcesses ? (
                                <div className="flex items-center justify-center py-8 border rounded-md">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : (
                                <div className="border rounded-md p-4 max-h-[300px] overflow-y-auto space-y-3">
                                    {processes.map((process) => {
                                        const isSelected = selectedProcesses.includes(process.id);
                                        const existingJP = existingJobProcesses.find(jp => jp.process_lookup_id === process.id);
                                        
                                        return (
                                            <div key={process.id} className="flex items-start space-x-3">
                                                <Checkbox
                                                    id={`process-${process.id}`}
                                                    checked={isSelected}
                                                    onCheckedChange={() => handleProcessToggle(process.id)}
                                                    className="mt-1"
                                                />
                                                <label
                                                    htmlFor={`process-${process.id}`}
                                                    className="text-sm cursor-pointer flex-1"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium">{process.sequence_number}. {process.name}</span>
                                                        {isEdit && existingJP && (
                                                            <Badge variant="outline" className="text-xs">
                                                                {existingJP.status}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    {process.description && (
                                                        <p className="text-muted-foreground text-xs mt-0.5">{process.description}</p>
                                                    )}
                                                </label>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            
                            {selectedProcesses.length > 0 && (
                                <p className="text-sm text-green-600">
                                    {selectedProcesses.length} process{selectedProcesses.length > 1 ? 'es' : ''} selected
                                </p>
                            )}
                            {!isEdit && selectedProcesses.length === 0 && (
                                <p className="text-sm text-amber-500">
                                    Please select at least one process
                                </p>
                            )}
                        </div>

                        {/* Assign to contributors - only when creating and at least one process selected */}
                        {!isEdit && selectedProcesses.length > 0 && (
                            <div className="col-span-2 space-y-2">
                                <Label>Assign to contributors (optional)</Label>
                                <p className="text-sm text-muted-foreground">
                                    Assign the selected processes to these contributors. They will be assigned to every process you selected above.
                                </p>
                                <div className="border rounded-md p-4 max-h-[200px] overflow-y-auto space-y-3">
                                    {contributors.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No contributors found.</p>
                                    ) : (
                                        contributors.map((c) => (
                                            <div key={c.id} className="flex items-center space-x-3">
                                                <Checkbox
                                                    id={`contributor-${c.id}`}
                                                    checked={selectedContributors.includes(c.id)}
                                                    onCheckedChange={() => handleContributorToggle(c.id)}
                                                />
                                                <label
                                                    htmlFor={`contributor-${c.id}`}
                                                    className="text-sm cursor-pointer flex-1"
                                                >
                                                    {c.full_name}
                                                    {c.email && (
                                                        <span className="text-muted-foreground ml-1">({c.email})</span>
                                                    )}
                                                </label>
                                            </div>
                                        ))
                                    )}
                                </div>
                                {selectedContributors.length > 0 && (
                                    <p className="text-sm text-green-600">
                                        {selectedContributors.length} contributor{selectedContributors.length !== 1 ? "s" : ""} selected
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading || (!isEdit && selectedProcesses.length === 0)}>
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : isEdit ? "Update" : "Create"}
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
