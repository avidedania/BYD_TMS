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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
            <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="pb-4 border-b">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <DialogTitle className="text-3xl font-bold mb-2">{client.company_name || client.full_name}</DialogTitle>
                            <DialogDescription className="text-base">
                                Complete client profile and information
                            </DialogDescription>
                        </div>
                        <Badge 
                            variant={statusColors[client.status || (client.is_active ? 'active' : 'inactive')] as any}
                            className="text-sm px-3 py-1.5"
                        >
                            {(client.status || (client.is_active ? 'active' : 'inactive')).toUpperCase()}
                        </Badge>
                    </div>
                </DialogHeader>

                <div className="space-y-6 mt-6">
                    {/* Company Information - Large Card */}
                    <Card className="border-2">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-xl flex items-center gap-2">
                                <Building2 className="h-6 w-6 text-primary" />
                                Company Information
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Building2 className="h-5 w-5 text-muted-foreground" />
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Company Name</p>
                                    </div>
                                    <p className="text-lg font-bold text-foreground">{client.company_name || "Not specified"}</p>
                                </div>
                                {client.industry && (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Briefcase className="h-5 w-5 text-muted-foreground" />
                                            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Industry</p>
                                        </div>
                                        <p className="text-lg font-medium text-foreground">{client.industry}</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Contact Information - Large Card */}
                    <Card className="border-2">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-xl flex items-center gap-2">
                                <User className="h-6 w-6 text-primary" />
                                Contact Information
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Contact Person */}
                            {client.contact_person && (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-3">
                                        <User className="h-5 w-5 text-muted-foreground" />
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Contact Person</p>
                                    </div>
                                    <p className="text-lg font-medium text-foreground">{client.contact_person}</p>
                                </div>
                            )}

                            {/* Email and Phone */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Mail className="h-5 w-5 text-muted-foreground" />
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Email Address</p>
                                    </div>
                                    <a 
                                        href={`mailto:${client.email}`}
                                        className="text-lg font-medium text-primary hover:underline block"
                                    >
                                        {client.email}
                                    </a>
                                </div>
                                {client.phone && (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Phone className="h-5 w-5 text-muted-foreground" />
                                            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Phone Number</p>
                                        </div>
                                        <a 
                                            href={`tel:${client.phone}`}
                                            className="text-lg font-medium text-primary hover:underline block"
                                        >
                                            {client.phone}
                                        </a>
                                    </div>
                                )}
                            </div>

                            {/* Address */}
                            {client.address && (
                                <div className="space-y-2 pt-2 border-t">
                                    <div className="flex items-center gap-2 mb-3">
                                        <MapPin className="h-5 w-5 text-muted-foreground" />
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Address</p>
                                    </div>
                                    <p className="text-base text-foreground leading-relaxed">{client.address}</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Account Information - Large Card */}
                    <Card className="border-2">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-xl flex items-center gap-2">
                                <Calendar className="h-6 w-6 text-primary" />
                                Account Information
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Calendar className="h-5 w-5 text-muted-foreground" />
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Client Since</p>
                                    </div>
                                    <p className="text-lg font-medium text-foreground">{formatDate(client.created_at)}</p>
                                </div>
                                {client.updated_at && (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Clock className="h-5 w-5 text-muted-foreground" />
                                            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Last Updated</p>
                                        </div>
                                        <p className="text-base font-medium text-foreground">
                                            {formatDateTime(client.updated_at)}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Client ID - Smaller Card */}
                    <Card className="bg-muted/50">
                        <CardContent className="pt-6">
                            <div className="space-y-2">
                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Client ID</p>
                                <p className="text-sm font-mono text-muted-foreground break-all">{client.id}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </DialogContent>
        </Dialog>
    );
}
