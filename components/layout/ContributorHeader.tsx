"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, Square, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { StopTimerDialog } from "@/components/processes/StopTimerDialog";

interface ActiveTimer {
    id: string;
    start_time: string;
    job_process_assignment?: {
        job_process?: {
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

interface ContributorHeaderProps {
    title?: string;
    description?: string;
    children?: React.ReactNode;
}

export function ContributorHeader({ title, description, children }: ContributorHeaderProps) {
    const pathname = usePathname();
    const { user } = useAuth();
    const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(null);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [stopDialogOpen, setStopDialogOpen] = useState(false);

    // Fetch active timer on mount and periodically
    useEffect(() => {
        if (user?.id) {
            fetchActiveTimer();
            const interval = setInterval(fetchActiveTimer, 30000); // Check every 30 seconds
            return () => clearInterval(interval);
        }
    }, [user?.id]);

    // Listen for timer started events from process pages
    useEffect(() => {
        const handleTimerStarted = () => {
            fetchActiveTimer();
        };
        window.addEventListener('timer-started', handleTimerStarted);
        return () => window.removeEventListener('timer-started', handleTimerStarted);
    }, [user?.id]);

    // Listen for timer stopped events from other components
    useEffect(() => {
        const handleTimerStoppedEvent = () => {
            setActiveTimer(null);
        };
        window.addEventListener('timer-stopped', handleTimerStoppedEvent);
        return () => window.removeEventListener('timer-stopped', handleTimerStoppedEvent);
    }, []);

    // Update timer display every second
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    const fetchActiveTimer = async () => {
        try {
            if (!user?.id) return;

            const response = await fetch(`/api/time-entries?employee_id=${user.id}`);
            const data = await response.json();
            if (data.success) {
                const active = data.data.find((entry: any) => !entry.end_time);
                setActiveTimer(active || null);
            }
        } catch (error) {
            console.error('Error fetching active timer:', error);
        }
    };

    const calculateElapsedTime = (startTime: string) => {
        const start = new Date(startTime);
        const diffMs = currentTime.getTime() - start.getTime();

        if (diffMs < 0) return "0h 0m 0s";

        const seconds = Math.floor((diffMs / 1000) % 60);
        const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
        const hours = Math.floor((diffMs / (1000 * 60 * 60)));

        return `${hours}h ${minutes}m ${seconds}s`;
    };

    const handleStopClick = () => {
        if (!activeTimer) return;
        setStopDialogOpen(true);
    };

    const handleTimerStopped = () => {
        setActiveTimer(null);
    };

    const formatElapsedTimeDisplay = () => {
        if (!activeTimer) return "0h 0m 0s";
        return calculateElapsedTime(activeTimer.start_time);
    };

    // Simple breadcrumb logic or title generation
    const getPageTitle = () => {
        if (title) return title;

        const segments = pathname.split('/').filter(Boolean);
        if (segments.length === 0) return "Dashboard";

        // Return the last segment formatted
        const lastSegment = segments[segments.length - 1];
        return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1).replace(/-/g, ' ');
    };

    return (
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-6 shadow-sm">
            {/* Left side - Page Title */}
            <div className="flex flex-col justify-center">
                <h1 className="text-lg font-semibold md:text-xl leading-none">
                    {getPageTitle()}
                </h1>
                {description && (
                    <p className="text-xs text-muted-foreground mt-1">
                        {description}
                    </p>
                )}
            </div>

            {/* Center - Active Timer (if running) */}
            {activeTimer && (
                <div className="hidden md:flex items-center gap-3 ml-auto mr-4 bg-primary/10 border border-primary/20 rounded-lg px-4 py-2">
                    <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary animate-pulse" />
                        <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground leading-tight">
                                {activeTimer.job_process_assignment?.job_process?.process?.name || "Active Task"}
                            </span>
                            <span className="text-sm font-mono font-bold text-primary tabular-nums">
                                {calculateElapsedTime(activeTimer.start_time)}
                            </span>
                        </div>
                    </div>
                    <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleStopClick}
                        className="h-8"
                    >
                        <Square className="h-3 w-3 mr-1" />
                        Stop
                    </Button>
                </div>
            )}

            {/* Mobile Active Timer */}
            {activeTimer && (
                <div className="flex md:hidden items-center gap-2 ml-auto mr-2">
                    <Badge variant="default" className="flex items-center gap-1 py-1.5">
                        <Clock className="h-3 w-3 animate-pulse" />
                        <span className="font-mono text-xs tabular-nums">
                            {calculateElapsedTime(activeTimer.start_time)}
                        </span>
                    </Badge>
                    <Button
                        variant="destructive"
                        size="icon"
                        onClick={handleStopClick}
                        className="h-7 w-7"
                    >
                        <Square className="h-3 w-3" />
                    </Button>
                </div>
            )}

            {/* Right side - Actions */}
            <div className={`flex items-center gap-3 ${!activeTimer ? 'ml-auto' : ''}`}>
                {children}
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>

            {/* Stop Timer Dialog */}
            {activeTimer && (
                <StopTimerDialog
                    open={stopDialogOpen}
                    onOpenChange={setStopDialogOpen}
                    timeEntryId={activeTimer.id}
                    processName={activeTimer.job_process_assignment?.job_process?.process?.name || "Active Task"}
                    elapsedTime={formatElapsedTimeDisplay()}
                    onSuccess={handleTimerStopped}
                />
            )}
        </header>
    );
}
