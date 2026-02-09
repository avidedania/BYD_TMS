import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, Plus } from "lucide-react";
import { CommentSection } from "@/components/comments/CommentSection";
import { AttachmentSection } from "@/components/attachments/AttachmentSection";

interface Task {
    id: string;
    job_id: string;
    task_name: string;
    description?: string;
    status: string;
    due_date?: string;
}

interface AddEditTaskDialogProps {
    open: boolean;
    onClose: () => void;
    task?: Task | null;
    onSuccess: () => void;
}

export function AddEditTaskDialog({ open, onClose, task, onSuccess }: AddEditTaskDialogProps) {
    const { toast } = useToast();
    const isEdit = !!task;

    const [clients, setClients] = useState<any[]>([]);
    const [jobs, setJobs] = useState<any[]>([]);
    const [filteredJobs, setFilteredJobs] = useState<any[]>([]);
    const [employees, setEmployees] = useState<any[]>([]);
    const [jobProcesses, setJobProcesses] = useState<any[]>([]); // Changed: processes for selected job
    const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
    const [selectedProcessId, setSelectedProcessId] = useState(""); // Changed: single process
    const [subtasks, setSubtasks] = useState<{ title: string; is_completed: boolean }[]>([]);
    const [newSubtask, setNewSubtask] = useState("");
    const [selectedClientId, setSelectedClientId] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        job_id: task?.job_id || "",
        process_id: "", // Added: required for new hierarchy
        task_name: task?.task_name || "",
        description: task?.description || "",
        status: task?.status || "pending",
        priority: (task as any)?.priority || "medium",
        start_date: (task as any)?.start_date || "",
        due_date: task?.due_date || "",
        estimated_hours: (task as any)?.estimated_hours || "",
    });

    useEffect(() => {
        if (open) {
            fetchClients();
            fetchJobs();
            fetchEmployees();
            if (isEdit && task?.id) {
                fetchTaskAssignments();
                fetchTaskProcess(); // Changed: fetch single process
                fetchSubtasks();
            }
        }
    }, [open, task]);

    // Filter jobs when client is selected
    useEffect(() => {
        if (selectedClientId) {
            const filtered = jobs.filter(job => job.client_id === selectedClientId);
            setFilteredJobs(filtered);
        } else {
            setFilteredJobs(jobs);
        }
    }, [selectedClientId, jobs]);

    // Fetch job processes when job is selected
    useEffect(() => {
        if (formData.job_id) {
            fetchJobProcesses(formData.job_id);
        } else {
            setJobProcesses([]);
            setSelectedProcessId("");
        }
    }, [formData.job_id]);

    const fetchClients = async () => {
        try {
            const response = await fetch('/api/clients?status=active');
            const data = await response.json();
            if (data.success) setClients(data.data);
        } catch (error) {
            console.error('Error fetching clients:', error);
        }
    };

    const fetchJobs = async () => {
        try {
            const response = await fetch('/api/jobs?status=active');
            const data = await response.json();
            if (data.success) setJobs(data.data);
        } catch (error) {
            console.error('Error fetching jobs:', error);
        }
    };

    const fetchEmployees = async () => {
        try {
            const response = await fetch('/api/employees?status=active');
            const data = await response.json();
            if (data.success) setEmployees(data.data);
        } catch (error) {
            console.error('Error fetching employees:', error);
        }
    };

    const fetchJobProcesses = async (jobId: string) => {
        try {
            const response = await fetch(`/api/jobs/${jobId}/processes`);
            const data = await response.json();
            if (data.success) {
                setJobProcesses(data.data);
            }
        } catch (error) {
            console.error('Error fetching job processes:', error);
        }
    };

    const fetchTaskAssignments = async () => {
        // This functionality is already partly handled by parent or previous implementations, 
        // but for completeness we might need to fetch assignments if we only have task ID.
        // Assuming parent passes assignments if needed, or we fetch them here.
        // For now, let's skip re-fetching assignments if we don't have an endpoint for it easily.
        // Actually, GET /api/tasks/[id] returns assignments.
        try {
            const response = await fetch(`/api/tasks/${task!.id}`);
            const data = await response.json();
            if (data.success && data.data.task_assignments) {
                setSelectedEmployees(data.data.task_assignments.map((a: any) => a.assigned_to));

                // Also set client ID if available from job
                if (data.data.job) {
                    setSelectedClientId(data.data.job.client.id); // Assuming client structure
                    // Actually job has client relation but structure might vary. 
                    // Let's rely on user selecting client/job if creating new. 
                    // For edit, we might need to pre-fill client.
                }
            }
        } catch (error) {
            console.error('Error fetching task details:', error);
        }
    };

    const fetchTaskProcess = async () => {
        try {
            const response = await fetch(`/api/tasks/${task!.id}`);
            const data = await response.json();
            if (data.success && data.data.process_id) {
                setSelectedProcessId(data.data.process_id);
                // Also set the process_id in formData
                setFormData(prev => ({ ...prev, process_id: data.data.process_id }));
            }
        } catch (error) {
            console.error('Error fetching task process:', error);
        }
    }

    const handleClientChange = (clientId: string) => {
        setSelectedClientId(clientId);
        // Reset job selection when client changes
        setFormData({ ...formData, job_id: "" });
    };

    const handleAddEmployee = (employeeId: string) => {
        if (!selectedEmployees.includes(employeeId)) {
            setSelectedEmployees([...selectedEmployees, employeeId]);
        }
    };

    const handleRemoveEmployee = (employeeId: string) => {
        setSelectedEmployees(selectedEmployees.filter(id => id !== employeeId));
    };

    const handleAddSubtask = () => {
        if (newSubtask.trim()) {
            setSubtasks([...subtasks, { title: newSubtask.trim(), is_completed: false }]);
            setNewSubtask("");
        }
    };

    const handleRemoveSubtask = (index: number) => {
        const newSubtasks = [...subtasks];
        newSubtasks.splice(index, 1);
        setSubtasks(newSubtasks);
    };

    const fetchSubtasks = async () => {
        try {
            const response = await fetch(`/api/tasks/${task!.id}`);
            const data = await response.json();
            if (data.success && data.data.subtasks) {
                setSubtasks(data.data.subtasks.map((st: any) => ({
                    title: st.title,
                    is_completed: st.is_completed
                })));
            }
        } catch (error) {
            console.error('Error fetching subtasks:', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const url = isEdit ? `/api/tasks/${task.id}` : "/api/tasks";
            const method = isEdit ? "PUT" : "POST";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    process_id: selectedProcessId, // Changed: single process
                    assigned_employees: selectedEmployees,
                    subtasks: subtasks,
                }),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to save task");
            }

            toast({
                title: "Success",
                description: `Task ${isEdit ? "updated" : "created"} successfully`,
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
            job_id: "",
            process_id: "", // Added: reset process_id
            task_name: "",
            description: "",
            status: "pending",
            priority: "medium",
            start_date: "",
            due_date: "",
            estimated_hours: "",
        });
        setSelectedEmployees([]);
        setSelectedProcessId(""); // Changed: reset single process
        setSubtasks([]);
        setNewSubtask("");
        setSelectedClientId("");
        setError("");
        onClose();
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit Task" : "Create New Task"}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? "Update task information" : "Fill in the details to create a new task"}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <Alert variant="destructive">
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 space-y-2">
                            <Label htmlFor="task_name">Task Name *</Label>
                            <Input
                                id="task_name"
                                value={formData.task_name}
                                onChange={(e) => setFormData({ ...formData, task_name: e.target.value })}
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
                                value={selectedClientId}
                                onValueChange={handleClientChange}
                                disabled={loading}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select client" />
                                </SelectTrigger>
                                <SelectContent>
                                    {clients.map((client) => (
                                        <SelectItem key={client.id} value={client.id}>
                                            {client.company_name || client.full_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="job_id">Job *</Label>
                            <Select
                                value={formData.job_id}
                                onValueChange={(value) => setFormData({ ...formData, job_id: value })}
                                disabled={loading || !selectedClientId}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder={selectedClientId ? "Select job" : "Select client first"} />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredJobs.map((job) => (
                                        <SelectItem key={job.id} value={job.id}>
                                            {job.job_name}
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
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="blocked">Blocked</SelectItem>
                                </SelectContent>
                            </Select>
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

                        <div className="space-y-2">
                            <Label htmlFor="start_date">Date (Daily Task)</Label>
                            <Input
                                id="start_date"
                                type="date"
                                value={formData.start_date}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    start_date: e.target.value,
                                    due_date: e.target.value // Sync due date for daily tasks
                                })}
                                disabled={loading}
                            />
                        </div>

                        {/* Due Date - Hidden or Read-only for Daily Tasks */}
                        <div className="space-y-2 opacity-50 pointer-events-none">
                            <Label htmlFor="due_date">Due Date</Label>
                            <Input
                                id="due_date"
                                type="date"
                                value={formData.due_date}
                                readOnly
                                disabled
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="estimated_hours">Estimated Hours</Label>
                            <Input
                                id="estimated_hours"
                                type="number"
                                step="0.5"
                                min="0"
                                placeholder="e.g., 8.5"
                                value={formData.estimated_hours}
                                onChange={(e) => setFormData({ ...formData, estimated_hours: e.target.value })}
                                disabled={loading}
                            />
                        </div>

                        <div className="col-span-2 space-y-2">
                            <Label htmlFor="process">Process *</Label>
                            <Select
                                value={selectedProcessId}
                                onValueChange={(value) => {
                                    setSelectedProcessId(value);
                                    setFormData({ ...formData, process_id: value });
                                }}
                                disabled={loading || !formData.job_id}
                            >
                                <SelectTrigger id="process">
                                    <SelectValue placeholder={
                                        !formData.job_id ? "Select a job first" :
                                            jobProcesses.length === 0 ? "No processes found" :
                                                "Select a process"
                                    } />
                                </SelectTrigger>
                                <SelectContent>
                                    {jobProcesses.length > 0 ? (
                                        jobProcesses.map((jp: any) => (
                                            <SelectItem key={jp.id} value={jp.id}>
                                                {jp.processes ?
                                                    `${jp.processes.sequence_number}. ${jp.processes.name}` :
                                                    "Unknown Process"
                                                }
                                            </SelectItem>
                                        ))
                                    ) : (
                                        <SelectItem value="no_processes" disabled>No active processes for this job</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            {!formData.job_id && (
                                <p className="text-sm text-muted-foreground">Please select a job to see available processes</p>
                            )}
                        </div>

                        {/* Subtasks Section */}
                        <div className="col-span-2 space-y-2">
                            <Label>Subtasks</Label>
                            <div className="flex gap-2">
                                <Input
                                    placeholder="Add a new subtask..."
                                    value={newSubtask}
                                    onChange={(e) => setNewSubtask(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddSubtask();
                                        }
                                    }}
                                />
                                <Button type="button" onClick={handleAddSubtask} variant="outline" size="icon">
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>

                            <ScrollArea className="h-[150px] w-full rounded-md border p-4">
                                <div className="space-y-2">
                                    {subtasks.length === 0 && (
                                        <p className="text-sm text-muted-foreground text-center italic py-2">
                                            No subtasks added yet.
                                        </p>
                                    )}
                                    {subtasks.map((st, index) => (
                                        <div key={index} className="flex items-center justify-between bg-muted/30 p-2 rounded-md group">
                                            <span className="text-sm">{st.title}</span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                                onClick={() => handleRemoveSubtask(index)}
                                            >
                                                <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </div>

                        <div className="col-span-2 space-y-2">
                            <Label htmlFor="assign_employee">Assign Employees</Label>
                            <Select
                                value=""
                                onValueChange={handleAddEmployee}
                                disabled={loading}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select employees to assign" />
                                </SelectTrigger>
                                <SelectContent>
                                    {employees
                                        .filter(emp => !selectedEmployees.includes(emp.id))
                                        .map((employee) => (
                                            <SelectItem key={employee.id} value={employee.id}>
                                                {employee.full_name}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>

                            {selectedEmployees.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {selectedEmployees.map((empId) => {
                                        const employee = employees.find(e => e.id === empId);
                                        return employee ? (
                                            <Badge key={empId} variant="secondary" className="gap-1">
                                                {employee.full_name}
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveEmployee(empId)}
                                                    className="ml-1 hover:bg-destructive/20 rounded-full"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </Badge>
                                        ) : null;
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : isEdit ? "Update" : "Create"}
                        </Button>
                    </DialogFooter>
                </form >

                {/* Comments Section - Only show for existing tasks */}
                {
                    isEdit && task?.id && (
                        <div className="mt-6 pt-6 border-t">
                            <CommentSection taskId={task.id} />
                        </div>
                    )
                }

                {/* Attachments Section - Only show for existing tasks */}
                {
                    isEdit && task?.id && (
                        <div className="mt-6 pt-6 border-t">
                            <AttachmentSection taskId={task.id} />
                        </div>
                    )
                }
            </DialogContent >
        </Dialog >
    );
}




