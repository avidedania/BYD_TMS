"use client";

import { useState } from "react";
import { ActivityLogItem } from "./ActivityLogItem";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface ActivityLogListProps {
    logs: any[];
    loading?: boolean;
    hasMore?: boolean;
    onLoadMore?: () => void;
}

export function ActivityLogList({ logs, loading = false, hasMore = false, onLoadMore }: ActivityLogListProps) {
    if (loading && logs.length === 0) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (logs.length === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-muted-foreground">No activity logs found</p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {logs.map((log) => (
                <ActivityLogItem key={log.id} log={log} />
            ))}

            {hasMore && (
                <div className="flex justify-center pt-4">
                    <Button
                        variant="outline"
                        onClick={onLoadMore}
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Loading...
                            </>
                        ) : (
                            "Load More"
                        )}
                    </Button>
                </div>
            )}
        </div>
    );
}
