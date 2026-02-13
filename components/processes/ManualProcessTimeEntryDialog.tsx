
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface Process {
    id: string; // This is job_process_id
    process: {
        name: string;
    };
    job: {
        job_name: string;
        client: {
            company_name: string;
        };
    };
}

export function ManualProcessTimeEntryDialog({ onEntryAdded }: { onEntryAdded: () => void }) {
    const { user } = useAuth();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [processes, setProcesses] = useState<Process[]>([]);
    const [selectedProcess, setSelectedProcess] = useState<string>("");
    const [date, setDate] = useState("");
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [notes, setNotes] = useState("");

    useEffect(() => {
        if (open && user?.id) {
            fetchAssignedProcesses();
        }
    }, [open, user?.id]);

    const fetchAssignedProcesses = async () => {
        try {
            // Fetch processes assigned to the current user
            const response = await fetch(`/api/job-processes?contributor_id=${user?.id}`);
            const data = await response.json();
            if (data.success) {
                setProcesses(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedProcess || !date || !startTime || !endTime || !notes) {
            toast.error("Please fill in all fields");
            return;
        }

        setLoading(true);
        try {
            const startDateTime = new Date(`${date}T${startTime}:00`);
            const endDateTime = new Date(`${date}T${endTime}:00`);

            if (endDateTime <= startDateTime) {
                throw new Error("End time must be after start time");
            }

            const response = await fetch('/api/time-entries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    job_process_id: selectedProcess,
                    employee_id: user?.id,
                    start_time: startDateTime.toISOString(),
                    end_time: endDateTime.toISOString(),
                    notes: notes,
                    is_manual_entry: true
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Time entry added successfully");
                setOpen(false);
                resetForm();
                onEntryAdded();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to add time entry");
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setSelectedProcess("");
        setDate("");
        setStartTime("");
        setEndTime("");
        setNotes("");
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Manual Entry
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Add Manual Time Entry</DialogTitle>
                    <DialogDescription>
                        Log time for work done outside the timer.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="grid gap-2">
                        <Label>Process <span className="text-destructive">*</span></Label>
                        <Select value={selectedProcess} onValueChange={setSelectedProcess} required>
                            <SelectTrigger>
                                <SelectValue placeholder="Select process..." />
                            </SelectTrigger>
                            <SelectContent>
                                {processes.map((p) => (
                                    <SelectItem key={p.id} value={p.id}>
                                        {p.process?.name} - {p.job?.job_name} ({p.job?.client?.company_name})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-2">
                        <Label>Date <span className="text-destructive">*</span></Label>
                        <Input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            required
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label>Start Time <span className="text-destructive">*</span></Label>
                            <Input
                                type="time"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>End Time <span className="text-destructive">*</span></Label>
                            <Input
                                type="time"
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label>Notes <span className="text-destructive">*</span></Label>
                        <Textarea
                            placeholder="What did you work on?"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            required
                        />
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Entry
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
