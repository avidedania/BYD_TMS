"use client";

import { useState, useEffect } from "react";
import { Clock, Calendar } from "lucide-react";

export function DashboardFooter() {
    const [time, setTime] = useState<Date | null>(null);

    useEffect(() => {
        setTime(new Date());
        const timer = setInterval(() => {
            setTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    const formattedTime = time?.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    }) || '--:--:--';

    const formattedDate = time?.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }) || '---';

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 h-9 bg-foreground dark:bg-background border-t border-border flex items-center justify-end px-6 gap-6">
            <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-background dark:text-foreground opacity-70" />
                <span className="text-sm font-medium text-background dark:text-foreground">
                    {formattedDate}
                </span>
            </div>
            <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-background dark:text-foreground opacity-70" />
                <span className="text-sm font-semibold text-background dark:text-foreground tabular-nums">
                    {formattedTime}
                </span>
            </div>
        </div>
    );
}
