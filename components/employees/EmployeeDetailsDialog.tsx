"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Phone, Mail, Briefcase, DollarSign, Calendar, Clock } from "lucide-react";

interface EmployeeDetailsDialogProps {
    open: boolean;
    onClose: () => void;
    employee: any;
}

export function EmployeeDetailsDialog({ open, onClose, employee }: EmployeeDetailsDialogProps) {
    if (!employee) return null;

    const formatDate = (date: string) => {
        return new Date(date).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    const formatDateTime = (date: string) => {
        return new Date(date).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-2xl">{employee.full_name}</DialogTitle>
                    <DialogDescription>
                        Complete employee profile and information
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-4">
                    {/* Status */}
                    <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Status</p>
                        <Badge variant={employee.is_active ? "default" : "destructive"}>
                            {employee.is_active ? "Active" : "Inactive"}
                        </Badge>
                    </div>

                    <Separator />

                    {/* Contact Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Email</p>
                            </div>
                            <p className="text-sm">{employee.email}</p>
                        </div>
                        {employee.phone && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Phone</p>
                                </div>
                                <p className="text-sm">{employee.phone}</p>
                            </div>
                        )}
                    </div>

                    <Separator />

                    {/* Work Information */}
                    <div className="grid grid-cols-2 gap-4">
                        {employee.department && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Department</p>
                                </div>
                                <p className="text-sm">{employee.department}</p>
                            </div>
                        )}
                        {employee.hourly_rate && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Hourly Rate</p>
                                </div>
                                <p className="text-sm">${employee.hourly_rate}/hour</p>
                            </div>
                        )}
                    </div>

                    <Separator />

                    {/* Account Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Joined</p>
                            </div>
                            <p className="text-sm">{formatDate(employee.created_at)}</p>
                        </div>
                        {employee.updated_at && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Last Updated</p>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {formatDateTime(employee.updated_at)}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Employee ID */}
                    <Separator />
                    <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Employee ID</p>
                        <p className="text-xs font-mono text-muted-foreground">{employee.id}</p>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
