"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Client {
    id: string;
    email: string;
    full_name: string;
    company_name: string;
    phone?: string;
    address?: string;
    is_active: boolean;
}

interface AddEditClientDialogProps {
    open: boolean;
    onClose: () => void;
    client?: Client | null;
    /** Called when save succeeds. When creating, may be called with the new client (e.g. after Done on password screen). */
    onSuccess: (createdClient?: Client) => void;
}

export function AddEditClientDialog({
    open,
    onClose,
    client,
    onSuccess,
}: AddEditClientDialogProps) {
    const { toast } = useToast();
    const isEdit = !!client;

    const [formData, setFormData] = useState({
        email: client?.email || "",
        full_name: client?.full_name || "",
        company_name: client?.company_name || "",
        phone: client?.phone || "",
        address: client?.address || "",
        is_active: client?.is_active ?? true,
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [generatedPassword, setGeneratedPassword] = useState("");
    const [passwordCopied, setPasswordCopied] = useState(false);
    const [createdClient, setCreatedClient] = useState<Client | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const url = isEdit ? `/api/clients/${client.id}` : "/api/clients";
            const method = isEdit ? "PUT" : "POST";

            const response = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to save client");
            }

            if (!isEdit && data.password) {
                setGeneratedPassword(data.password);
                if (data.data) setCreatedClient(data.data);
            } else {
                toast({
                    title: "Success",
                    description: `Client ${isEdit ? "updated" : "created"} successfully`,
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
        if (!client?.id) return;

        setLoading(true);
        setError("");

        try {
            const response = await fetch(`/api/clients/${client.id}/reset-password`, {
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
            company_name: "",
            phone: "",
            address: "",
            is_active: true,
        });
        setError("");
        setGeneratedPassword("");
        setPasswordCopied(false);
        setCreatedClient(null);
        onClose();
    };

    const copyPassword = () => {
        navigator.clipboard.writeText(generatedPassword);
        setPasswordCopied(true);
        setTimeout(() => setPasswordCopied(false), 2000);
    };

    if (generatedPassword) {
        return (
            <Dialog open={open} onOpenChange={handleClose}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{isEdit ? "Password Reset Successful" : "Client Created Successfully"}</DialogTitle>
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
                                <Button type="button" variant="outline" size="icon" onClick={copyPassword}>
                                    {passwordCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                </Button>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                                The client should change this password after first login
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button onClick={() => { onSuccess(createdClient ?? undefined); handleClose(); }}>Done</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit Client" : "Add New Client"}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? "Update client information" : "Create a new client account"}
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
                        <Label htmlFor="company_name">Company Name *</Label>
                        <Input
                            id="company_name"
                            value={formData.company_name}
                            onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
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
                        <Label htmlFor="address">Address</Label>
                        <Textarea
                            id="address"
                            value={formData.address}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            disabled={loading}
                            rows={3}
                        />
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
                                Generate a new password for this client
                            </p>
                        </div>
                    )}

                    <div className="flex items-center space-x-2">
                        <Checkbox
                            id="is_active"
                            checked={formData.is_active}
                            onCheckedChange={(checked) =>
                                setFormData({ ...formData, is_active: checked as boolean })
                            }
                            disabled={loading}
                        />
                        <Label htmlFor="is_active" className="cursor-pointer">Active</Label>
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
            </DialogContent>
        </Dialog>
    );
}
