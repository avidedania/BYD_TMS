"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Employee {
    id: string;
    email: string;
    full_name: string;
    phone?: string;
    department: string;
    hourly_rate?: number;
    is_active: boolean;
    can_assign_jobs?: boolean;
}

interface AddEditEmployeeDialogProps {
    open: boolean;
    onClose: () => void;
    employee?: Employee | null;
    onSuccess: () => void;
}

export function AddEditEmployeeDialog({
    open,
    onClose,
    employee,
    onSuccess,
}: AddEditEmployeeDialogProps) {
    const { toast } = useToast();
    const isEdit = !!employee;

    const [formData, setFormData] = useState({
        email: employee?.email || "",
        full_name: employee?.full_name || "",
        phone: employee?.phone || "",
        department: employee?.department || "",
        hourly_rate: employee?.hourly_rate || "",
        can_assign_jobs: employee?.can_assign_jobs ?? false,
    });

    // Update form data when employee prop changes (for edit mode)
    useEffect(() => {
        if (employee) {
            setFormData({
                email: employee.email || "",
                full_name: employee.full_name || "",
                phone: employee.phone || "",
                department: employee.department || "",
                hourly_rate: employee.hourly_rate || "",
                can_assign_jobs: employee.can_assign_jobs ?? false,
            });
        } else {
            setFormData({
                email: "",
                full_name: "",
                phone: "",
                department: "",
                hourly_rate: "",
                can_assign_jobs: false,
            });
        }
    }, [employee]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [generatedPassword, setGeneratedPassword] = useState("");
    const [passwordCopied, setPasswordCopied] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const url = isEdit
                ? `/api/employees/${employee.id}`
                : "/api/employees";

            const method = isEdit ? "PUT" : "POST";

            const payload = isEdit
                ? { ...formData }
                : { ...formData, is_active: true };
            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to save contributor");
            }

            if (!isEdit && data.password) {
                // Show generated password
                setGeneratedPassword(data.password);
            } else {
                // Close dialog and refresh list
                toast({
                    title: "Success",
                    description: `Contributor ${isEdit ? "updated" : "created"} successfully`,
                });
                onSuccess();
                handleClose();
            }
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async () => {
        if (!employee?.id) return;

        setLoading(true);
        setError("");

        try {
            const response = await fetch(`/api/employees/${employee.id}/reset-password`, {
                method: "POST",
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to reset password");
            }

            setGeneratedPassword(data.password);
            toast({
                title: "Password Reset",
                description: "New password generated successfully",
            });
        } catch (err: any) {
            setError(err.message);
            toast({
                title: "Error",
                description: err.message,
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setFormData({
            email: "",
            full_name: "",
            phone: "",
            department: "",
            hourly_rate: "",
            can_assign_jobs: false,
        });
        setError("");
        setGeneratedPassword("");
        setPasswordCopied(false);
        onClose();
    };

    const copyPassword = () => {
        navigator.clipboard.writeText(generatedPassword);
        setPasswordCopied(true);
        setTimeout(() => setPasswordCopied(false), 2000);
    };

    // If password was generated, show it
    if (generatedPassword) {
        return (
            <Dialog open={open} onOpenChange={handleClose}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{isEdit ? "Password Reset Successful" : "Contributor Created Successfully"}</DialogTitle>
                        <DialogDescription>
                            Save this password - it won't be shown again
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <Label>Email</Label>
                            <p className="text-sm font-medium">{formData.email}</p>
                        </div>

                        <div>
                            <Label>Temporary Password</Label>
                            <div className="flex gap-2 mt-1">
                                <Input value={generatedPassword} readOnly className="font-mono" />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={copyPassword}
                                >
                                    {passwordCopied ? (
                                        <Check className="h-4 w-4" />
                                    ) : (
                                        <Copy className="h-4 w-4" />
                                    )}
                                </Button>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                                The contributor should change this password after first login
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            onClick={() => {
                                onSuccess();
                                handleClose();
                            }}
                        >
                            Done
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit Contributor" : "Add New Contributor"}</DialogTitle>
                    <DialogDescription>
                        {isEdit
                            ? "Update contributor information"
                            : "Create a new contributor account"}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <Alert variant="destructive">
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="email">Email *</Label>
                        <Input
                            id="email"
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            required
                            disabled={isEdit || loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="full_name">Full Name *</Label>
                        <Input
                            id="full_name"
                            value={formData.full_name}
                            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="phone">Phone</Label>
                        <Input
                            id="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            disabled={loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="department">Department *</Label>
                        <Input
                            id="department"
                            value={formData.department}
                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="hourly_rate">Hourly Rate (Rupees per hour) *</Label>
                        <Input
                            id="hourly_rate"
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.hourly_rate}
                            onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })}
                            placeholder="45.00"
                            required
                            disabled={loading}
                        />
                        <p className="text-xs text-muted-foreground">
                            Enter the hourly rate in rupees (e.g., 45.00)
                        </p>
                    </div>

                    <div className="space-y-3 rounded-lg border p-3 bg-muted/30">
                        <Label className="text-xs font-medium text-muted-foreground">Permissions</Label>
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <Label htmlFor="can_assign_jobs" className="text-sm font-medium">Can assign work</Label>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    When on, this contributor can assign others to processes (Assigned Processes).
                                </p>
                            </div>
                            <Switch
                                id="can_assign_jobs"
                                checked={formData.can_assign_jobs}
                                onCheckedChange={(checked) =>
                                    setFormData({ ...formData, can_assign_jobs: checked })
                                }
                                disabled={loading}
                            />
                        </div>
                    </div>

                    {isEdit && (
                        <div className="space-y-2">
                            <Label>Password Reset</Label>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleResetPassword}
                                disabled={loading}
                                className="w-full"
                            >
                                Reset Password
                            </Button>
                            <p className="text-xs text-muted-foreground">
                                Generate a new password for this contributor
                            </p>
                        </div>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : isEdit ? "Update" : "Create"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
