"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { StepIndicator } from "@/components/ui/step-indicator";
import { AddEditClientDialog } from "@/components/clients/AddEditClientDialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Loader2, Plus, User, Briefcase, ListChecks, X } from "lucide-react";

interface Client {
    id: string;
    full_name: string;
    company_name: string;
    email?: string;
}

interface Process {
    id: string;
    name: string;
    sequence_number: number;
}

interface JobProcess {
    id: string;
    process_lookup_id: string;
    process?: { id: string; name: string; sequence_number: number };
}

interface Contributor {
    id: string;
    full_name: string;
    email?: string;
}

// Step 0: client → Step 1: job details → Step 2: select processes (job is created on Next) → Step 3: assign contributors to created job's processes
const STEPS = [
    { label: "Choose client" },
    { label: "Job details" },
    { label: "Select processes" },
    { label: "Assign contributors" },
];

export interface CreateJobStepperDialogProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    /** When "card", renders inline in a Card (no modal). When "dialog", uses a modal dialog. */
    variant?: "dialog" | "card";
}

export function CreateJobStepperDialog({ open, onClose, onSuccess, variant = "dialog" }: CreateJobStepperDialogProps) {
    const { toast } = useToast();
    const [step, setStep] = useState(0);
    const [error, setError] = useState("");

    const [clients, setClients] = useState<Client[]>([]);
    const [selectedClientId, setSelectedClientId] = useState("");
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [isAddClientOpen, setIsAddClientOpen] = useState(false);

    const [jobFormData, setJobFormData] = useState({
        job_name: "",
        description: "",
        start_date: "",
        end_date: "",
        status: "active",
        brand: "",
        medium: "",
        size: "",
        quantity: "" as string | number,
        priority: "medium",
        cta: "",
        mandates: "",
    });
    const [processes, setProcesses] = useState<Process[]>([]);
    const [selectedProcessIds, setSelectedProcessIds] = useState<string[]>([]);

    const [createdJobId, setCreatedJobId] = useState<string | null>(null);
    const [jobProcesses, setJobProcesses] = useState<JobProcess[]>([]);
    const [contributors, setContributors] = useState<Contributor[]>([]);
    const [assignmentsByJobProcess, setAssignmentsByJobProcess] = useState<Record<string, string[]>>({});
    // Per-process settings: priority, start/end date, notes (each process can have its own)
    type ProcessSettings = { priority: string; start_date: string; end_date: string; notes: string };
    const [perProcessSettings, setPerProcessSettings] = useState<Record<string, ProcessSettings>>({});

    const [loading, setLoading] = useState(false);
    const [loadingJobProcesses, setLoadingJobProcesses] = useState(false);
    const [jobProcessesError, setJobProcessesError] = useState<string | null>(null);
    const [createProcessWarning, setCreateProcessWarning] = useState<string | null>(null);

    const resetState = () => {
        setStep(0);
        setError("");
        setSelectedClientId("");
        setSelectedClient(null);
        setJobFormData({
            job_name: "",
            description: "",
            start_date: "",
            end_date: "",
            status: "active",
            brand: "",
            medium: "",
            size: "",
            quantity: "",
            priority: "medium",
            cta: "",
            mandates: "",
        });
        setSelectedProcessIds([]);
        setCreatedJobId(null);
        setJobProcesses([]);
        setAssignmentsByJobProcess({});
        setPerProcessSettings({});
        setJobProcessesError(null);
        setCreateProcessWarning(null);
    };

    useEffect(() => {
        if (open) {
            resetState();
            fetchClients();
            fetchProcesses();
            fetchContributors();
        }
    }, [open]);

    const fetchClients = async () => {
        try {
            const res = await fetch("/api/clients?status=active", { credentials: "include" });
            const data = await res.json();
            if (data.success) {
                setClients(data.data || []);
            } else {
                toast({
                    title: "Could not load clients",
                    description: data.error || "You may not have permission to list clients.",
                    variant: "destructive",
                });
                setClients([]);
            }
        } catch (e) {
            console.error("Error fetching clients:", e);
            toast({
                title: "Could not load clients",
                description: "Network error. Try again.",
                variant: "destructive",
            });
            setClients([]);
        }
    };

    const fetchProcesses = async () => {
        try {
            const res = await fetch("/api/processes");
            const data = await res.json();
            if (data.success) setProcesses(data.data || []);
        } catch (e) {
            console.error("Error fetching processes:", e);
        }
    };

    const fetchContributors = async () => {
        try {
            const res = await fetch("/api/employees", { credentials: "include" });
            const data = await res.json();
            if (data.success) setContributors((data.data || []).filter((e: any) => e.is_active !== false));
        } catch (e) {
            console.error("Error fetching contributors:", e);
        }
    };

    const fetchJobProcesses = async (jobId: string, warningIfEmpty?: string | null) => {
        setLoadingJobProcesses(true);
        setJobProcessesError(null);
        try {
            const res = await fetch(`/api/job-processes?job_id=${jobId}`);
            const data = await res.json();
            if (!data.success) {
                setJobProcessesError(data.error || "Failed to load processes");
                setJobProcesses([]);
                return;
            }
            const list = Array.isArray(data.data) ? data.data : [];
            setJobProcesses(list);
            if (list.length === 0 && warningIfEmpty) setJobProcessesError(warningIfEmpty);
            setAssignmentsByJobProcess(
                list.reduce((acc: Record<string, string[]>, jp: JobProcess) => {
                    acc[jp.id] = [];
                    return acc;
                }, {})
            );
            setPerProcessSettings((prev) => {
                const next = { ...prev };
                list.forEach((jp: JobProcess) => {
                    if (!next[jp.id]) next[jp.id] = { priority: "medium", start_date: "", end_date: "", notes: "" };
                });
                return next;
            });
        } catch (e) {
            console.error("Error fetching job processes:", e);
            setJobProcessesError("Could not load processes. Please try again.");
            setJobProcesses([]);
        } finally {
            setLoadingJobProcesses(false);
        }
    };

    const handleAddClientSuccess = (createdClient?: Client) => {
        if (createdClient?.id) {
            setSelectedClientId(createdClient.id);
            setSelectedClient(createdClient);
            setClients((prev) => (prev.some((c) => c.id === createdClient.id) ? prev : [...prev, createdClient]));
        }
        fetchClients();
        setIsAddClientOpen(false);
    };

    const handleProcessToggle = (processId: string) => {
        setSelectedProcessIds((prev) =>
            prev.includes(processId) ? prev.filter((id) => id !== processId) : [...prev, processId]
        );
    };

    const setProcessSetting = (jobProcessId: string, field: keyof ProcessSettings, value: string) => {
        setPerProcessSettings((prev) => ({
            ...prev,
            [jobProcessId]: {
                ...(prev[jobProcessId] ?? { priority: "medium", start_date: "", end_date: "", notes: "" }),
                [field]: value,
            },
        }));
    };

    const handleContributorToggle = (jobProcessId: string, contributorId: string) => {
        setAssignmentsByJobProcess((prev) => {
            const list = prev[jobProcessId] || [];
            const next = list.includes(contributorId)
                ? list.filter((id) => id !== contributorId)
                : [...list, contributorId];
            return { ...prev, [jobProcessId]: next };
        });
    };

    const handleNextFromStep0 = () => {
        setError("");
        if (!selectedClientId) {
            setError("Please select a client or create a new one.");
            return;
        }
        const client = clients.find((c) => c.id === selectedClientId) || selectedClient;
        if (client) setSelectedClient(client);
        setStep(1);
    };

    const handleNextFromStep1 = () => {
        setError("");
        if (!jobFormData.job_name.trim()) {
            setError("Job name is required.");
            return;
        }
        const client = clients.find((c) => c.id === selectedClientId) || selectedClient;
        if (client) setSelectedClient(client);
        setStep(2);
    };

    // Step 2 = Job details, Step 3 = Select processes. Job is created when user clicks Next on Step 3 (this handler).
    // The created job has details from jobFormData + processes from selectedProcessIds; Step 4 then assigns contributors to those job processes.
    const handleNextFromStep2 = async () => {
        setError("");
        if (selectedProcessIds.length === 0) {
            setError("Please select at least one process.");
            return;
        }
        setLoading(true);
        try {
            // Ensure process IDs are strings (UUIDs) so the API stores them correctly in job_processes.
            const processIdsToSend = selectedProcessIds.map((id) => String(id));
            const payload: Record<string, unknown> = {
                client_id: selectedClientId,
                job_name: jobFormData.job_name.trim(),
                status: jobFormData.status,
                priority: jobFormData.priority,
                process_ids: processIdsToSend,
            };
            if (jobFormData.description?.trim()) payload.description = jobFormData.description.trim();
            if (jobFormData.start_date) payload.start_date = jobFormData.start_date;
            if (jobFormData.end_date) payload.end_date = jobFormData.end_date;
            if (jobFormData.brand?.trim()) payload.brand = jobFormData.brand.trim();
            if (jobFormData.medium?.trim()) payload.medium = jobFormData.medium.trim();
            if (jobFormData.size?.trim()) payload.size = jobFormData.size.trim();
            if (jobFormData.quantity !== "" && jobFormData.quantity != null) payload.quantity = jobFormData.quantity;
            if (jobFormData.cta?.trim()) payload.cta = jobFormData.cta.trim();
            if (jobFormData.mandates?.trim()) payload.mandates = jobFormData.mandates.trim();
            const res = await fetch("/api/jobs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                credentials: "include",
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error || "Failed to create job");
            const jobId = data.data?.id;
            if (!jobId) throw new Error("Job created but no ID returned");
            setCreatedJobId(jobId);
            // Use job_processes from create response when available (so Step 4 always has the list)
            const createdJobProcesses = data.data?.job_processes;
            const warning = data.warning ?? null;
            setCreateProcessWarning(warning);
            if (Array.isArray(createdJobProcesses) && createdJobProcesses.length > 0) {
                setJobProcesses(createdJobProcesses);
                setJobProcessesError(null);
                setAssignmentsByJobProcess(
                    createdJobProcesses.reduce((acc: Record<string, string[]>, jp: JobProcess) => {
                        acc[jp.id] = [];
                        return acc;
                    }, {})
                );
                setPerProcessSettings(
                    createdJobProcesses.reduce((acc: Record<string, ProcessSettings>, jp: JobProcess) => {
                        acc[jp.id] = { priority: "medium", start_date: "", end_date: "", notes: "" };
                        return acc;
                    }, {})
                );
            } else {
                await fetchJobProcesses(jobId, warning);
            }
            setStep(3);
        } catch (err: any) {
            setError(err.message || "Failed to create job");
            toast({ title: "Error", description: err.message, variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        setError("");
        setStep((s) => Math.max(0, s - 1));
    };

    const handleFinishAssignments = async () => {
        setError("");
        const hasAny = Object.values(assignmentsByJobProcess).some((arr) => arr.length > 0);
        if (!hasAny) {
            toast({
                title: "Job created",
                description: "No assignments added. You can assign later from the Assignments page.",
            });
            onSuccess();
            handleClose();
            return;
        }
        setLoading(true);
        try {
            let successCount = 0;
            let failCount = 0;
            const defaultSettings: ProcessSettings = { priority: "medium", start_date: "", end_date: "", notes: "" };
            for (const [jobProcessId, contributorIds] of Object.entries(assignmentsByJobProcess)) {
                if (contributorIds.length === 0) continue;
                const settings = perProcessSettings[jobProcessId] ?? defaultSettings;
                for (const contributorId of contributorIds) {
                    const res = await fetch("/api/job-process-assignments", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({
                            job_process_id: jobProcessId,
                            contributor_id: contributorId,
                            priority: settings.priority,
                            start_date: settings.start_date || null,
                            end_date: settings.end_date || null,
                            description: settings.notes?.trim() || null,
                        }),
                    });
                    const data = await res.json();
                    if (data.success) successCount++;
                    else failCount++;
                }
            }
            if (successCount > 0) {
                toast({
                    title: "Success",
                    description: `${successCount} assignment(s) created${failCount > 0 ? `; ${failCount} failed.` : "."}`,
                });
            }
            onSuccess();
            handleClose();
        } catch (err: any) {
            setError(err.message || "Failed to create assignments");
            toast({ title: "Error", description: err.message, variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        resetState();
        onClose();
    };

    const currentClient = selectedClient || clients.find((c) => c.id === selectedClientId);

    const stepperContent = (
        <>
            <div className="flex-shrink-0 px-6 sm:px-8 pt-6 pb-4 border-b bg-muted/30">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-2xl font-semibold tracking-tight">Create New Job</h2>
                        <p className="text-muted-foreground text-base mt-1.5 max-w-2xl">
                            Follow the four steps to set the client, job details, processes, and contributor assignments. You can go back anytime.
                        </p>
                    </div>
                    {variant === "card" && (
                        <Button variant="ghost" size="icon" onClick={handleClose} className="shrink-0" aria-label="Back to list">
                            <X className="h-5 w-5" />
                        </Button>
                    )}
                </div>
                <div className="w-full flex justify-center mt-6">
                    <StepIndicator steps={STEPS} currentStep={step} />
                </div>
            </div>

            <ScrollArea className="flex-1 min-h-0">
                <div className="px-6 sm:px-8 py-6 space-y-6">
                            {error && (
                                <Alert variant="destructive" className="rounded-lg">
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                            {/* Step 0: Choose client */}
                            {step === 0 && (
                                <Card className="border-0 shadow-none bg-transparent">
                                    <CardHeader className="px-0 pt-0">
                                        <CardTitle className="text-lg flex items-center gap-2">
                                            <User className="h-5 w-5 text-muted-foreground" />
                                            Choose client
                                        </CardTitle>
                                        <CardDescription className="text-sm">
                                            Select the client this job belongs to. You can add a new client if they are not in the list.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="px-0 pb-0 space-y-6">
                                        <div className="space-y-2 max-w-md">
                                            <Label htmlFor="client-select" className="text-sm font-medium">Client</Label>
                                            <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                                                <SelectTrigger id="client-select" className="h-11 w-full min-w-0">
                                                    <SelectValue placeholder="Select a client" />
                                                </SelectTrigger>
                                                <SelectContent
                                                    position="popper"
                                                    side="bottom"
                                                    sideOffset={4}
                                                    align="start"
                                                    collisionPadding={12}
                                                    className="z-[200] max-h-[min(60vh,20rem)] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)]"
                                                >
                                                    {clients.map((c) => (
                                                        <SelectItem key={c.id} value={c.id} className="truncate">
                                                            {c.company_name} — {c.full_name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <p className="text-xs text-muted-foreground">Required. This cannot be changed after the job is created.</p>
                                        </div>
                                        <Separator className="my-6" />
                                        <div>
                                            <p className="text-sm text-muted-foreground mb-3">Not in the list?</p>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="h-11 px-4"
                                                onClick={() => setIsAddClientOpen(true)}
                                            >
                                                <Plus className="mr-2 h-4 w-4" />
                                                Create new client
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Step 1: Job details */}
                            {step === 1 && (
                                <div className="space-y-6">
                                    {currentClient && (
                                        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-4 py-3">
                                            <User className="h-4 w-4 text-muted-foreground shrink-0" />
                                            <div className="text-sm">
                                                <span className="text-muted-foreground">Client for this job: </span>
                                                <span className="font-medium">{currentClient.company_name} — {currentClient.full_name}</span>
                                            </div>
                                        </div>
                                    )}
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="text-lg flex items-center gap-2">
                                                <Briefcase className="h-5 w-5 text-muted-foreground" />
                                                Job details
                                            </CardTitle>
                                            <CardDescription>
                                                Basic information and schedule for the job. Name is required; other fields are optional.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="md:col-span-2 space-y-2">
                                                    <Label htmlFor="job_name" className="text-sm font-medium">Job name</Label>
                                                    <Input
                                                        id="job_name"
                                                        value={jobFormData.job_name}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, job_name: e.target.value })}
                                                        placeholder="e.g. Q1 Campaign – Brand A"
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                    <p className="text-xs text-muted-foreground">A short, recognizable name for this job.</p>
                                                </div>
                                                <div className="md:col-span-2 space-y-2">
                                                    <Label htmlFor="description" className="text-sm font-medium">Description</Label>
                                                    <Textarea
                                                        id="description"
                                                        value={jobFormData.description}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, description: e.target.value })}
                                                        placeholder="Optional notes or scope"
                                                        rows={3}
                                                        disabled={loading}
                                                        className="resize-none"
                                                    />
                                                </div>
                                                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div className="space-y-2">
                                                        <Label htmlFor="job_cta" className="text-sm font-medium">CTA</Label>
                                                        <Textarea
                                                            id="job_cta"
                                                            value={jobFormData.cta}
                                                            onChange={(e) => setJobFormData({ ...jobFormData, cta: e.target.value })}
                                                            placeholder="Optional"
                                                            rows={3}
                                                            disabled={loading}
                                                            className="resize-none"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label htmlFor="job_mandates" className="text-sm font-medium">Mandates</Label>
                                                        <Textarea
                                                            id="job_mandates"
                                                            value={jobFormData.mandates}
                                                            onChange={(e) => setJobFormData({ ...jobFormData, mandates: e.target.value })}
                                                            placeholder="Optional"
                                                            rows={3}
                                                            disabled={loading}
                                                            className="resize-none"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Status</Label>
                                                    <Select
                                                        value={jobFormData.status}
                                                        onValueChange={(v) => setJobFormData({ ...jobFormData, status: v })}
                                                    >
                                                        <SelectTrigger className="h-11 w-full min-w-0"><SelectValue /></SelectTrigger>
                                                        <SelectContent
                                                            position="popper"
                                                            side="bottom"
                                                            sideOffset={4}
                                                            align="start"
                                                            collisionPadding={12}
                                                            className="z-[200] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)]"
                                                        >
                                                            <SelectItem value="active">Active</SelectItem>
                                                            <SelectItem value="on_hold">On Hold</SelectItem>
                                                            <SelectItem value="completed">Completed</SelectItem>
                                                            <SelectItem value="cancelled">Cancelled</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Priority</Label>
                                                    <Select
                                                        value={jobFormData.priority}
                                                        onValueChange={(v) => setJobFormData({ ...jobFormData, priority: v })}
                                                    >
                                                        <SelectTrigger className="h-11 w-full min-w-0"><SelectValue /></SelectTrigger>
                                                        <SelectContent
                                                            position="popper"
                                                            side="bottom"
                                                            sideOffset={4}
                                                            align="start"
                                                            collisionPadding={12}
                                                            className="z-[200] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)]"
                                                        >
                                                            <SelectItem value="low">Low</SelectItem>
                                                            <SelectItem value="medium">Medium</SelectItem>
                                                            <SelectItem value="high">High</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Start date</Label>
                                                    <Input
                                                        type="date"
                                                        value={jobFormData.start_date}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, start_date: e.target.value })}
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">End date</Label>
                                                    <Input
                                                        type="date"
                                                        value={jobFormData.end_date}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, end_date: e.target.value })}
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                            </div>
                                            <Separator />
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Brand</Label>
                                                    <Input
                                                        value={jobFormData.brand}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, brand: e.target.value })}
                                                        placeholder="Optional"
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Medium</Label>
                                                    <Input
                                                        value={jobFormData.medium}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, medium: e.target.value })}
                                                        placeholder="Optional"
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Size</Label>
                                                    <Input
                                                        value={jobFormData.size}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, size: e.target.value })}
                                                        placeholder="Optional"
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-sm font-medium">Quantity</Label>
                                                    <Input
                                                        type="number"
                                                        min={1}
                                                        value={jobFormData.quantity === "" ? "" : jobFormData.quantity}
                                                        onChange={(e) => setJobFormData({ ...jobFormData, quantity: e.target.value ? Number(e.target.value) : "" })}
                                                        placeholder="Optional"
                                                        disabled={loading}
                                                        className="h-11"
                                                    />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            )}

                            {/* Step 2: Select processes */}
                            {step === 2 && (
                                <div className="space-y-6">
                                    <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-muted/40 px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <User className="h-4 w-4 text-muted-foreground shrink-0" />
                                            <span className="text-sm text-muted-foreground">Client:</span>
                                            <span className="text-sm font-medium">{currentClient?.company_name} — {currentClient?.full_name}</span>
                                        </div>
                                        <Separator orientation="vertical" className="h-5" />
                                        <div className="flex items-center gap-2">
                                            <Briefcase className="h-4 w-4 text-muted-foreground shrink-0" />
                                            <span className="text-sm text-muted-foreground">Job:</span>
                                            <span className="text-sm font-medium">{jobFormData.job_name || "—"}</span>
                                        </div>
                                    </div>
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="text-lg flex items-center gap-2">
                                                <ListChecks className="h-5 w-5 text-muted-foreground" />
                                                Select processes
                                            </CardTitle>
                                            <CardDescription>
                                                Choose which workflow processes are part of this job. At least one is required. Order is shown by the sequence number.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="px-0 sm:px-6">
                                            <div className="rounded-lg border overflow-hidden">
                                                <ScrollArea className="h-[min(320px,50vh)]">
                                                    <Table>
                                                        <TableHeader>
                                                            <TableRow className="hover:bg-transparent bg-muted/50">
                                                                <TableHead className="w-14 py-3.5 font-medium text-muted-foreground">#</TableHead>
                                                                <TableHead className="py-3.5 font-medium text-muted-foreground">Process name</TableHead>
                                                                <TableHead className="w-24 text-right py-3.5 font-medium text-muted-foreground">Include</TableHead>
                                                            </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                            {processes.map((p) => (
                                                                <TableRow
                                                                    key={p.id}
                                                                    className="cursor-pointer hover:bg-muted/40 transition-colors"
                                                                    onClick={() => handleProcessToggle(p.id)}
                                                                >
                                                                    <TableCell className="font-mono text-muted-foreground py-3">
                                                                        {p.sequence_number}
                                                                    </TableCell>
                                                                    <TableCell className="font-medium py-3">
                                                                        {p.name}
                                                                    </TableCell>
                                                                    <TableCell className="text-right py-3">
                                                                        <Checkbox
                                                                            id={`p-${p.id}`}
                                                                            checked={selectedProcessIds.includes(p.id)}
                                                                            onCheckedChange={() => handleProcessToggle(p.id)}
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            className="data-[state=checked]:bg-primary"
                                                                        />
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </ScrollArea>
                                            </div>
                                            {selectedProcessIds.length > 0 && (
                                                <div className="mt-4 flex items-center gap-2">
                                                    <Badge variant="secondary" className="font-normal">
                                                        {selectedProcessIds.length} process{selectedProcessIds.length !== 1 ? "es" : ""} selected
                                                    </Badge>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                </div>
                            )}

                            {/* Step 4: Assign each process to contributors; each process has its own priority, dates, notes */}
                            {step === 3 && (
                                <div className="space-y-5">
                                    <div className="rounded-lg border bg-muted/30 p-4">
                                        <div className="flex items-center gap-2">
                                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">Job</span>
                                        </div>
                                        <p className="text-sm text-muted-foreground mt-1">
                                            {currentClient?.company_name} — {jobFormData.job_name || "—"}
                                        </p>
                                            <p className="text-xs text-muted-foreground mt-2">
                                                For each process below, set priority, dates, notes, and assign contributors. You can skip and assign later from Assigned Processes.
                                            </p>
                                        </div>

                                    {loadingJobProcesses ? (
                                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                            <p className="text-sm text-muted-foreground">Loading job processes…</p>
                                        </div>
                                    ) : jobProcessesError ? (
                                        <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
                                            <Alert variant="destructive" className="max-w-md">
                                                <AlertDescription>{jobProcessesError}</AlertDescription>
                                            </Alert>
                                            {createdJobId && (
                                                <Button variant="outline" onClick={() => fetchJobProcesses(createdJobId)}>
                                                    Retry loading processes
                                                </Button>
                                            )}
                                        </div>
                                    ) : jobProcesses.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-12 gap-4 text-center max-w-md mx-auto">
                                            <p className="text-sm text-muted-foreground">
                                                No processes were loaded for this job. If you selected processes in Step 3, try retrying below. You can also finish without assignments and add them later from Assigned Processes.
                                            </p>
                                            {createdJobId && (
                                                <Button variant="outline" onClick={() => fetchJobProcesses(createdJobId)}>
                                                    Retry loading processes
                                                </Button>
                                            )}
                                        </div>
                                    ) : (
                                        <ScrollArea className="h-[min(520px,60vh)]">
                                            <div className="space-y-5 pr-4">
                                                {jobProcesses.map((jp) => {
                                                    const settings = perProcessSettings[jp.id] ?? { priority: "medium", start_date: "", end_date: "", notes: "" };
                                                    return (
                                                        <Card key={jp.id} className="overflow-hidden">
                                                            <CardHeader className="py-3 px-4 bg-muted/40 border-b">
                                                                <div className="flex items-center justify-between">
                                                                    <CardTitle className="text-base flex items-center gap-2">
                                                                        <ListChecks className="h-4 w-4 text-muted-foreground" />
                                                                        {jp.process?.name ?? "Process"}
                                                                    </CardTitle>
                                                                    {(assignmentsByJobProcess[jp.id]?.length ?? 0) > 0 && (
                                                                        <Badge variant="secondary" className="font-normal text-xs">
                                                                            {(assignmentsByJobProcess[jp.id]?.length ?? 0)} assigned
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            </CardHeader>
                                                            <CardContent className="p-4 space-y-4">
                                                                {/* Per-process: Priority, Start date, End date */}
                                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                                    <div className="space-y-1.5">
                                                                        <Label className="text-xs font-medium text-muted-foreground">Priority</Label>
                                                                        <Select
                                                                            value={settings.priority}
                                                                            onValueChange={(v) => setProcessSetting(jp.id, "priority", v)}
                                                                        >
                                                                            <SelectTrigger className="h-9 w-full min-w-0"><SelectValue /></SelectTrigger>
                                                                            <SelectContent
                                                                                position="popper"
                                                                                side="bottom"
                                                                                sideOffset={4}
                                                                                align="start"
                                                                                collisionPadding={12}
                                                                                className="z-[200] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)]"
                                                                            >
                                                                                <SelectItem value="low">Low</SelectItem>
                                                                                <SelectItem value="medium">Medium</SelectItem>
                                                                                <SelectItem value="high">High</SelectItem>
                                                                            </SelectContent>
                                                                        </Select>
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <Label className="text-xs font-medium text-muted-foreground">Start date</Label>
                                                                        <Input
                                                                            type="date"
                                                                            value={settings.start_date}
                                                                            onChange={(e) => setProcessSetting(jp.id, "start_date", e.target.value)}
                                                                            className="h-9"
                                                                        />
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <Label className="text-xs font-medium text-muted-foreground">End date</Label>
                                                                        <Input
                                                                            type="date"
                                                                            value={settings.end_date}
                                                                            onChange={(e) => setProcessSetting(jp.id, "end_date", e.target.value)}
                                                                            min={settings.start_date}
                                                                            className="h-9"
                                                                        />
                                                                    </div>
                                                                </div>
                                                                {/* Per-process: Notes */}
                                                                <div className="space-y-1.5">
                                                                    <Label className="text-xs font-medium text-muted-foreground">Notes (optional)</Label>
                                                                    <Textarea
                                                                        placeholder="Instructions or context for this process..."
                                                                        value={settings.notes}
                                                                        onChange={(e) => setProcessSetting(jp.id, "notes", e.target.value)}
                                                                        rows={2}
                                                                        className="resize-none text-sm"
                                                                    />
                                                                </div>
                                                                {/* Contributors for this process */}
                                                                <div className="space-y-1.5">
                                                                    <Label className="text-xs font-medium text-muted-foreground">Assign contributors</Label>
                                                                    <div className="rounded-md border bg-muted/20 p-2 max-h-[160px] overflow-y-auto space-y-1">
                                                                        {contributors.length === 0 ? (
                                                                            <p className="text-sm text-muted-foreground text-center py-3">No contributors available.</p>
                                                                        ) : (
                                                                            contributors.map((c) => {
                                                                                const selected = (assignmentsByJobProcess[jp.id] || []).includes(c.id);
                                                                                return (
                                                                                    <label
                                                                                        key={c.id}
                                                                                        className={cn(
                                                                                            "flex items-center gap-3 rounded-md px-2 py-1.5 cursor-pointer transition-colors",
                                                                                            selected ? "bg-primary/10" : "hover:bg-muted/50"
                                                                                        )}
                                                                                    >
                                                                                        <Checkbox
                                                                                            checked={selected}
                                                                                            onCheckedChange={() => handleContributorToggle(jp.id, c.id)}
                                                                                        />
                                                                                        <span className="text-sm font-medium flex-1 truncate">{c.full_name}</span>
                                                                                        {c.email && (
                                                                                            <span className="text-xs text-muted-foreground truncate max-w-[160px]">{c.email}</span>
                                                                                        )}
                                                                                    </label>
                                                                                );
                                                                            })
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </CardContent>
                                                        </Card>
                                                    );
                                                })}
                                            </div>
                                        </ScrollArea>
                                    )}
                                </div>
                            )}
                        </div>
                    </ScrollArea>

                    <div className="flex-shrink-0 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between sm:items-center px-6 sm:px-8 py-5 border-t bg-muted/20">
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-start order-2 sm:order-1 flex-1 sm:flex-initial">
                            {variant === "card" && (
                                <Button type="button" variant="outline" onClick={handleClose} disabled={loading} className="min-w-[120px] rounded-lg">
                                    Back to list
                                </Button>
                            )}
                            {step > 0 ? (
                                <Button type="button" variant="outline" onClick={handleBack} disabled={loading} className="min-w-[100px]">
                                    Back
                                </Button>
                            ) : variant !== "card" && (
                                <Button type="button" variant="outline" onClick={handleClose} className="min-w-[100px]">
                                    Cancel
                                </Button>
                            )}
                        </div>
                        <div className="flex-1 min-w-2 hidden sm:block" />
                        <div className="flex gap-3 order-1 sm:order-2 shrink-0">
                            {step === 0 && (
                                <Button onClick={handleNextFromStep0} className="min-w-[100px]">Next</Button>
                            )}
                            {step === 1 && (
                                <Button onClick={handleNextFromStep1} disabled={loading} className="min-w-[100px]">Next</Button>
                            )}
                            {step === 2 && (
                                <Button onClick={handleNextFromStep2} disabled={loading || selectedProcessIds.length === 0} className="min-w-[120px]">
                                    {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating job…</> : "Next"}
                                </Button>
                            )}
                            {step === 3 && (
                                <Button onClick={handleFinishAssignments} disabled={loading} className="min-w-[160px]">
                                    {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</> : "Create job and assign"}
                                </Button>
                            )}
                        </div>
                    </div>
        </>
    );

    if (variant === "card" && !open) return null;
    if (variant === "card") {
        return (
            <>
                <Card className="w-full flex flex-col min-h-[78vh] overflow-hidden rounded-xl border-2 shadow-sm">
                    <div className="flex flex-col flex-1 min-h-0">
                        {stepperContent}
                    </div>
                </Card>
                <AddEditClientDialog
                    open={isAddClientOpen}
                    onClose={() => setIsAddClientOpen(false)}
                    onSuccess={handleAddClientSuccess}
                />
            </>
        );
    }
    return (
        <>
            <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
                <DialogContent className="max-w-[90rem] w-[95vw] min-h-[85vh] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
                    {stepperContent}
                </DialogContent>
            </Dialog>
            <AddEditClientDialog
                open={isAddClientOpen}
                onClose={() => setIsAddClientOpen(false)}
                onSuccess={handleAddClientSuccess}
            />
        </>
    );
}
