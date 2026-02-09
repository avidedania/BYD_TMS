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
import { Building2, User, Mail, Phone, Calendar, Clock, MapPin, Briefcase } from "lucide-react";

interface ClientDetailsDialogProps {
    open: boolean;
    onClose: () => void;
    client: any;
}

const statusColors: Record<string, string> = {
    active: "default",
    inactive: "secondary",
    pending: "outline",
};

export function ClientDetailsDialog({ open, onClose, client }: ClientDetailsDialogProps) {
    if (!client) return null;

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
                    <DialogTitle className="text-2xl">{client.company_name}</DialogTitle>
                    <DialogDescription>
                        Complete client profile and information
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-4">
                    {/* Status */}
                    <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Status</p>
                        <Badge variant={statusColors[client.status || 'active'] as any}>
                            {(client.status || 'active').toUpperCase()}
                        </Badge>
                    </div>

                    <Separator />

                    {/* Company Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Company Name</p>
                            </div>
                            <p className="text-sm font-semibold">{client.company_name}</p>
                        </div>
                        {client.industry && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Briefcase className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Industry</p>
                                </div>
                                <p className="text-sm">{client.industry}</p>
                            </div>
                        )}
                    </div>

                    <Separator />

                    {/* Contact Person */}
                    {client.contact_person && (
                        <>
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <User className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Contact Person</p>
                                </div>
                                <p className="text-sm">{client.contact_person}</p>
                            </div>
                            <Separator />
                        </>
                    )}

                    {/* Contact Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Email</p>
                            </div>
                            <p className="text-sm">{client.email}</p>
                        </div>
                        {client.phone && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Phone</p>
                                </div>
                                <p className="text-sm">{client.phone}</p>
                            </div>
                        )}
                    </div>

                    {/* Address */}
                    {client.address && (
                        <>
                            <Separator />
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <MapPin className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Address</p>
                                </div>
                                <p className="text-sm text-muted-foreground">{client.address}</p>
                            </div>
                        </>
                    )}

                    <Separator />

                    {/* Account Information */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <p className="text-sm font-medium">Client Since</p>
                            </div>
                            <p className="text-sm">{formatDate(client.created_at)}</p>
                        </div>
                        {client.updated_at && (
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm font-medium">Last Updated</p>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {formatDateTime(client.updated_at)}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Client ID */}
                    <Separator />
                    <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Client ID</p>
                        <p className="text-xs font-mono text-muted-foreground">{client.id}</p>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
