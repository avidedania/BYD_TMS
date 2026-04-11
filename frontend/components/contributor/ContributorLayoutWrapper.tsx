"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { ActiveProcessTabs } from "@/components/contributor/ActiveProcessTabs";
import { PendingProcessMarquee } from "@/components/contributor/PendingProcessMarquee";
import { StopTimerDialog } from "@/components/processes/StopTimerDialog";
import { getJobProcessDisplayName } from "@/lib/process-display";
import { toast } from "sonner";

interface ActiveTimer {
    id: string;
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

interface ContributorLayoutWrapperProps {
    children: React.ReactNode;
}

export function ContributorLayoutWrapper({ children }: ContributorLayoutWrapperProps) {
    const { user } = useAuth();
    const router = useRouter();
    const [activeTimers, setActiveTimers] = useState<ActiveTimer[]>([]);
    const [tabsMinimized, setTabsMinimized] = useState(false);
    const [stopTimerDialogOpen, setStopTimerDialogOpen] = useState(false);
    const [selectedTimerId, setSelectedTimerId] = useState<string | null>(null);

    // Fetch active timers
    const fetchActiveTimers = useCallback(async () => {
        if (!user?.id) return;
        
        try {
            const res = await fetch(`/api/time-entries?employee_id=${user.id}&active_only=true`);
            const data = await res.json();
            if (data.success && data.data) {
                const active = data.data.filter((entry: any) => !entry.end_time);
                setActiveTimers(active);
            }
        } catch (error) {
            console.error('Error fetching active timers:', error);
        }
    }, [user?.id]);

    // Initial fetch and periodic refresh
    useEffect(() => {
        fetchActiveTimers();
        const interval = setInterval(fetchActiveTimers, 30000); // Refresh every 30 seconds
        return () => clearInterval(interval);
    }, [fetchActiveTimers]);

    // Listen for timer events
    useEffect(() => {
        const handleTimerStarted = () => {
            fetchActiveTimers();
        };
        const handleTimerStopped = () => {
            fetchActiveTimers();
        };
        const handleTimerPaused = () => {
            fetchActiveTimers();
        };
        const handleTimerResumed = () => {
            fetchActiveTimers();
        };
        
        window.addEventListener('timer-started', handleTimerStarted);
        window.addEventListener('timer-stopped', handleTimerStopped);
        window.addEventListener('timer-paused', handleTimerPaused);
        window.addEventListener('timer-resumed', handleTimerResumed);
        
        return () => {
            window.removeEventListener('timer-started', handleTimerStarted);
            window.removeEventListener('timer-stopped', handleTimerStopped);
            window.removeEventListener('timer-paused', handleTimerPaused);
            window.removeEventListener('timer-resumed', handleTimerResumed);
        };
    }, [fetchActiveTimers]);

    // Handle selecting a timer - navigate to that process
    const handleSelectTimer = (timerId: string) => {
        const timer = activeTimers.find(t => t.id === timerId);
        if (timer?.job_process_assignment?.job_process?.id) {
            const processId = timer.job_process_assignment.job_process.id;
            router.push(`/contributor_dashboard/assigned-processes?processId=${processId}`);
        }
    };

    // Handle stopping a timer
    const handleStopTimer = (timerId: string) => {
        setSelectedTimerId(timerId);
        setStopTimerDialogOpen(true);
    };

    // Handle pausing a timer
    const handlePauseTimer = async (timerId: string) => {
        try {
            const response = await fetch(`/api/time-entries/${timerId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'pause' }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Timer paused");
                fetchActiveTimers();
                window.dispatchEvent(new CustomEvent('timer-paused'));
            } else {
                throw new Error(data.error || "Failed to pause timer");
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to pause timer");
        }
    };

    // Handle resuming a timer
    const handleResumeTimer = async (timerId: string) => {
        try {
            const response = await fetch(`/api/time-entries/${timerId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'resume' }),
            });

            const data = await response.json();
            if (data.success) {
                toast.success("Timer resumed");
                fetchActiveTimers();
                window.dispatchEvent(new CustomEvent('timer-resumed'));
            } else {
                throw new Error(data.error || "Failed to resume timer");
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to resume timer");
        }
    };

    // Get timer info for dialog
    const getTimerInfo = (timerId: string) => {
        const timer = activeTimers.find(t => t.id === timerId);
        if (!timer) return { name: 'Process', elapsed: '00:00:00' };
        
        const jp = timer.job_process_assignment?.job_process;
        const name = jp ? getJobProcessDisplayName(
            jp.process?.name || 'Process',
            { isRevision: jp.is_revision, revisionNumber: jp.revision_number }
        ) : 'Process';
        
        const elapsed = (() => {
            const accumulatedSeconds = (timer.accumulated_duration_minutes || 0) * 60;
            
            // If paused, use accumulated time only
            if (timer.paused_at) {
                const totalSeconds = accumulatedSeconds;
                const hrs = Math.floor(totalSeconds / 3600);
                const mins = Math.floor((totalSeconds % 3600) / 60);
                const secs = totalSeconds % 60;
                return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            } else {
                // If running, add current session time to accumulated
                const start = new Date(timer.start_time).getTime();
                const currentSessionSeconds = Math.floor((Date.now() - start) / 1000);
                const totalSeconds = accumulatedSeconds + currentSessionSeconds;
                const hrs = Math.floor(totalSeconds / 3600);
                const mins = Math.floor((totalSeconds % 3600) / 60);
                const secs = totalSeconds % 60;
                return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            }
        })();
        
        return { name, elapsed };
    };

    const handleTimerStopped = () => {
        setActiveTimers(prev => prev.filter(t => t.id !== selectedTimerId));
        setSelectedTimerId(null);
        window.dispatchEvent(new CustomEvent('timer-stopped'));
    };

    return (
        <>
            {/* Shared Sticky Container for Marquee and Active Timer Tabs */}
            <div className="sticky top-16 z-40 flex flex-col w-full">
                <PendingProcessMarquee />
                
                {activeTimers.length > 0 && (
                    <ActiveProcessTabs
                        activeTimers={activeTimers}
                        selectedTimerId={null}
                        onSelectTimer={handleSelectTimer}
                        onStopTimer={handleStopTimer}
                        onPauseTimer={handlePauseTimer}
                        onResumeTimer={handleResumeTimer}
                        minimized={tabsMinimized}
                        onToggleMinimize={() => setTabsMinimized(!tabsMinimized)}
                    />
                )}
            </div>
            
            {/* Main content */}
            <div>
                {children}
            </div>

            {/* Stop Timer Dialog */}
            {selectedTimerId && (
                <StopTimerDialog
                    open={stopTimerDialogOpen}
                    onOpenChange={(open) => {
                        setStopTimerDialogOpen(open);
                        if (!open) setSelectedTimerId(null);
                    }}
                    timeEntryId={selectedTimerId}
                    processName={getTimerInfo(selectedTimerId).name}
                    elapsedTime={getTimerInfo(selectedTimerId).elapsed}
                    onSuccess={handleTimerStopped}
                />
            )}
        </>
    );
}
