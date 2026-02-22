"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
    CheckSquare,
    Briefcase,
    User,
    MessageSquare,
    Upload,
    Clock,
    Edit,
    Trash2,
    Plus,
    Play,
    Pause
} from "lucide-react";
import { format } from "date-fns";

interface ActivityLogItemProps {
    log: any;
}

export function ActivityLogItem({ log }: ActivityLogItemProps) {
    const getIcon = () => {
        switch (log.entity_type) {
            case 'task': return <CheckSquare className="h-4 w-4" />;
            case 'job': return <Briefcase className="h-4 w-4" />;
            case 'client': return <User className="h-4 w-4" />;
            case 'employee': return <User className="h-4 w-4" />;
            case 'file': return <Upload className="h-4 w-4" />;
            case 'comment': return <MessageSquare className="h-4 w-4" />;
            default: return <Clock className="h-4 w-4" />;
        }
    };

    const getActionIcon = () => {
        switch (log.action) {
            case 'created': return <Plus className="h-3 w-3" />;
            case 'updated': return <Edit className="h-3 w-3" />;
            case 'deleted': return <Trash2 className="h-3 w-3" />;
            case 'started_timer': return <Play className="h-3 w-3" />;
            case 'stopped_timer': return <Pause className="h-3 w-3" />;
            default: return null;
        }
    };

    const getActionColor = (): "default" | "secondary" | "destructive" => {
        switch (log.action) {
            case 'created': return 'default';
            case 'updated': return 'secondary';
            case 'deleted': return 'destructive';
            default: return 'secondary';
        }
    };

    const getUserTypeBadgeVariant = (): "default" | "secondary" | "destructive" => {
        switch (log.user_type) {
            case 'admin': return 'destructive';
            case 'employee': return 'default';
            case 'client': return 'secondary';
            default: return 'secondary';
        }
    };

    return (
        <Card>
            <CardContent className="p-4">
                <div className="flex items-start gap-3">
                    <div className="mt-1 p-2 rounded-full bg-muted">
                        {getIcon()}
                    </div>
                    <div className="flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                                <p className="text-sm font-medium">
                                    {log.description || `${log.action} ${log.entity_type}`}
                                </p>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs text-muted-foreground">
                                        by {log.user_name}
                                    </span>
                                    <Badge variant={getUserTypeBadgeVariant()} className="text-xs">
                                        {log.user_type === 'employee' ? 'contributor' : log.user_type}
                                    </Badge>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge variant={getActionColor()} className="gap-1">
                                    {getActionIcon()}
                                    {log.action}
                                </Badge>
                            </div>
                        </div>

                        {log.entity_name && (
                            <p className="text-xs text-muted-foreground">
                                {log.entity_type}: <span className="font-medium">{log.entity_name}</span>
                            </p>
                        )}

                        {log.metadata && Object.keys(log.metadata).length > 0 && (
                            <div className="text-xs text-muted-foreground bg-muted p-2 rounded">
                                {Object.entries(log.metadata).map(([key, value]) => (
                                    <div key={key}>
                                        <span className="font-medium">{key}:</span> {JSON.stringify(value)}
                                    </div>
                                ))}
                            </div>
                        )}

                        <p className="text-xs text-muted-foreground">
                            {format(new Date(log.created_at), 'MMM dd, yyyy HH:mm:ss')}
                        </p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
