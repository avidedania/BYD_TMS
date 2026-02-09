"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Task {
    id: string;
    task_name: string;
    job: {
        job_name: string;
        client: {
            company_name: string;
        };
    };
}

export function ManualTimeEntryDialog({ onEntryAdded }: { onEntryAdded: () => void }) {
    const { toast } = useToast();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [selectedTask, setSelectedTask] = useState<string>("");
    const [date, setDate] = useState("");
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [notes, setNotes] = useState("");

    useEffect(() => {
        if (open) {
            fetchAssignedTasks();
        }
    }, [open]);

    const fetchAssignedTasks = async () => {
        try {
            const employeeId = localStorage.getItem('employee_id');
            if (!employeeId) return;

            // Fetching all tasks for now, filtering logic can be improved later
            const response = await fetch('/api/tasks');
            const data = await response.json();
            if (data.success) {
                setTasks(data.data);
            }
        } catch (error) {
            console.error('Error fetching tasks:', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedTask || !date || !startTime || !endTime || !notes) {
            toast({
                title: "Missing Information",
                description: "Please fill in all fields",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);
        try {
            const employeeId = localStorage.getItem('employee_id');
            if (!employeeId) throw new Error("User not found");

            const startDateTime = new Date(`${date}T${startTime}:00`);
            const endDateTime = new Date(`${date}T${endTime}:00`);

            if (endDateTime <= startDateTime) {
                throw new Error("End time must be after start time");
            }

            const response = await fetch('/api/time-entries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    task_id: selectedTask,
                    employee_id: employeeId,
                    start_time: startDateTime.toISOString(),
                    end_time: endDateTime.toISOString(),
                    notes: notes,
                    is_manual_entry: true
                }),
            });

            const data = await response.json();
            if (data.success) {
                toast({
                    title: "Success",
                    description: "Time entry added successfully",
                });
                setOpen(false);
                resetForm();
                onEntryAdded();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to add time entry",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setSelectedTask("");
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
                        <Label>Task <span className="text-destructive">*</span></Label>
                        <Select value={selectedTask} onValueChange={setSelectedTask} required>
                            <SelectTrigger>
                                <SelectValue placeholder="Select task..." />
                            </SelectTrigger>
                            <SelectContent>
                                {tasks.map((task) => (
                                    <SelectItem key={task.id} value={task.id}>
                                        {task.task_name}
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
