"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    X,
    Clock,
    Play,
    Square,
    ChevronDown,
    Maximize2,
    Minimize2,
    Pause
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getJobProcessDisplayName } from "@/lib/process-display";

interface ActiveTimer {
    id: string; // time_entry id
    start_time: string;
    paused_at?: string | null;
    accumulated_duration_minutes?: number | null;
    job_process_assignment?: {
        id: string;
        job_process?: {
            id: string;
            is_revision?: boolean;
            revision_number?: number | null;
            process?: {
                name: string;
            };
            job?: {
                job_name: string;
                client?: {
                    company_name: string;
                };
            };
        };
    };
}

interface ActiveProcessTabsProps {
    activeTimers: ActiveTimer[];
    selectedTimerId: string | null;
    onSelectTimer: (timerId: string) => void;
    onStopTimer: (timerId: string) => void;
    onPauseTimer?: (timerId: string) => void;
    onResumeTimer?: (timerId: string) => void;
    minimized?: boolean;
    onToggleMinimize?: () => void;
}

export function ActiveProcessTabs({
    activeTimers,
    selectedTimerId,
    onSelectTimer,
    onStopTimer,
    onPauseTimer,
    onResumeTimer,
    minimized = false,
    onToggleMinimize
}: ActiveProcessTabsProps) {
    const [elapsedTimes, setElapsedTimes] = useState<Record<string, number>>({});

    // Update elapsed times every second
    useEffect(() => {
        const updateElapsed = () => {
            const newElapsed: Record<string, number> = {};
            activeTimers.forEach(timer => {
                const accumulatedSeconds = (timer.accumulated_duration_minutes || 0) * 60;
                
                // If paused, use accumulated time only
                if (timer.paused_at) {
                    newElapsed[timer.id] = accumulatedSeconds;
                } else {
                    // If running, add current session time to accumulated
                    const start = new Date(timer.start_time).getTime();
                    const currentSessionSeconds = Math.floor((Date.now() - start) / 1000);
                    newElapsed[timer.id] = accumulatedSeconds + currentSessionSeconds;
                }
            });
            setElapsedTimes(newElapsed);
        };

        updateElapsed();
        const interval = setInterval(updateElapsed, 1000);
        return () => clearInterval(interval);
    }, [activeTimers]);

    const formatElapsedTime = (seconds: number) => {
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    if (activeTimers.length === 0) {
        return null;
    }

    const getProcessName = (timer: ActiveTimer) => {
        const jp = timer.job_process_assignment?.job_process;
        if (!jp) return 'Process';
        return getJobProcessDisplayName(
            jp.process?.name || 'Process',
            { isRevision: jp.is_revision, revisionNumber: jp.revision_number }
        );
    };

    const getJobInfo = (timer: ActiveTimer) => {
        const jp = timer.job_process_assignment?.job_process;
        if (!jp?.job) return '';
        return `${jp.job.client?.company_name || ''} • ${jp.job.job_name || ''}`;
    };

    // Minimized view - just show count and total time
    if (minimized) {
        const totalSeconds = Object.values(elapsedTimes).reduce((a, b) => a + b, 0);
        const hasRunningTimers = activeTimers.some(t => !t.paused_at);
        
        return (
            <div 
                className={cn(
                    "relative w-full text-white px-4 py-2 flex items-center justify-between cursor-pointer border-b shadow-sm",
                    hasRunningTimers ? "bg-red-600" : "bg-blue-600"
                )}
                onClick={onToggleMinimize}
            >
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <div className={cn(
                            "w-2 h-2 rounded-full",
                            hasRunningTimers ? "bg-white animate-pulse" : "bg-white"
                        )} />
                        <span className="font-medium">{activeTimers.length} Active Timer{activeTimers.length !== 1 ? 's' : ''}</span>
                    </div>
                    <span className="font-mono text-lg">{formatElapsedTime(totalSeconds)}</span>
                </div>
                <Button variant="ghost" size="sm" className="text-white hover:bg-black/20">
                    <Maximize2 className="h-4 w-4" />
                </Button>
            </div>
        );
    }

    return (
        <div className="relative w-full bg-background border-b shadow-sm">
            {/* Tab Bar */}
            <div className="flex items-center h-12 px-2 gap-1">
                {/* Recording indicator */}
                <div className="flex items-center gap-2 px-3 py-1 bg-red-100 dark:bg-red-900/30 rounded-lg mr-2">
                    <div className={cn(
                        "w-2 h-2 rounded-full",
                        activeTimers.some(t => !t.paused_at) 
                            ? "bg-red-500 animate-pulse" 
                            : "bg-blue-500"
                    )} />
                    <span className="text-xs font-medium text-red-700 dark:text-red-300">
                        {activeTimers.some(t => !t.paused_at) ? "Active" : "Paused"}
                    </span>
                </div>

                {/* Tabs */}
                <div className="flex-1 overflow-x-auto">
                    <div className="flex items-center gap-1">
                        {activeTimers.map(timer => {
                            const isSelected = selectedTimerId === timer.id;
                            const elapsed = elapsedTimes[timer.id] || 0;
                            
                            return (
                                <div
                                    key={timer.id}
                                    className={cn(
                                        "flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all min-w-[200px] max-w-[300px]",
                                        isSelected 
                                            ? "bg-primary text-primary-foreground" 
                                            : "bg-muted/50 hover:bg-muted"
                                    )}
                                    onClick={() => onSelectTimer(timer.id)}
                                >
                                    {/* Timer indicator */}
                                    <Clock className={cn(
                                        "h-4 w-4 flex-shrink-0",
                                        isSelected ? "text-primary-foreground" : "text-red-500"
                                    )} />
                                    
                                    {/* Process info */}
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">
                                            {getProcessName(timer)}
                                        </p>
                                        <p className={cn(
                                            "text-xs truncate",
                                            isSelected ? "text-primary-foreground/70" : "text-muted-foreground"
                                        )}>
                                            {getJobInfo(timer)}
                                        </p>
                                    </div>
                                    
                                    {/* Elapsed time */}
                                    <span className={cn(
                                        "font-mono text-xs flex-shrink-0",
                                        isSelected ? "text-primary-foreground" : "text-red-600 dark:text-red-400",
                                        timer.paused_at && "opacity-60"
                                    )}>
                                        {formatElapsedTime(elapsed)}
                                    </span>
                                    
                                    {/* Pause/Resume or Stop button */}
                                    <div className="flex items-center gap-1">
                                        {timer.paused_at ? (
                                            // Resume button
                                            onResumeTimer && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onResumeTimer(timer.id);
                                                    }}
                                                    className={cn(
                                                        "p-1.5 rounded-md",
                                                        isSelected 
                                                            ? "bg-primary-foreground/20 hover:bg-primary-foreground/30" 
                                                            : "bg-green-100 hover:bg-green-200 dark:bg-green-900/40"
                                                    )}
                                                    title="Resume timer"
                                                >
                                                    <Play className={cn(
                                                        "h-4 w-4",
                                                        isSelected ? "text-primary-foreground" : "text-green-600"
                                                    )} />
                                                </button>
                                            )
                                        ) : (
                                            // Pause button
                                            onPauseTimer && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onPauseTimer(timer.id);
                                                    }}
                                                    className={cn(
                                                        "p-1.5 rounded-md",
                                                        isSelected 
                                                            ? "bg-primary-foreground/20 hover:bg-primary-foreground/30" 
                                                            : "bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/40"
                                                    )}
                                                    title="Pause timer"
                                                >
                                                    <Pause className={cn(
                                                        "h-4 w-4",
                                                        isSelected ? "text-primary-foreground" : "text-blue-600"
                                                    )} />
                                                </button>
                                            )
                                        )}
                                        
                                        {/* Stop button */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onStopTimer(timer.id);
                                            }}
                                            className={cn(
                                                "p-1.5 rounded-md",
                                                isSelected 
                                                    ? "bg-primary-foreground/20 hover:bg-primary-foreground/30" 
                                                    : "bg-red-100 hover:bg-red-200 dark:bg-red-900/40"
                                            )}
                                            title="Stop timer"
                                        >
                                            <Square className={cn(
                                                "h-4 w-4",
                                                isSelected ? "text-primary-foreground" : "text-red-500"
                                            )} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Minimize button */}
                {onToggleMinimize && (
                    <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={onToggleMinimize}
                        className="ml-2"
                    >
                        <Minimize2 className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </div>
    );
}
