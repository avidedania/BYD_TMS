"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { MouseEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAssignmentsRealtime } from "@/hooks/use-realtime-subscription";

interface Assignment {
    id: string;
    status: string;
    job_process?: {
        process?: { name: string };
        job?: { job_name: string; job_number?: string };
    };
}

export function PendingProcessMarquee() {
    const { user } = useAuth();
    const [pendingAssignments, setPendingAssignments] = useState<Assignment[]>([]);
    const [loading, setLoading] = useState(true);
    const containerRef = useRef<HTMLDivElement>(null);

    const fetchAssignments = useCallback(async () => {
        if (!user?.id) { 
            setLoading(false); 
            return; 
        }
        try {
            // Explicitly filter by contributor_id to ensure personal count
            // even if the user is an admin viewing the contributor dashboard.
            const res = await fetch(`/api/job-process-assignments?contributor_id=${user.id}`);
            const data = await res.json();
            if (data.success && data.data) {
                const pending = data.data.filter((a: any) => a.status === "pending" || !a.status);
                setPendingAssignments(pending);
            }
        } catch (error) {
            console.error("Error fetching assignments for marquee:", error);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        fetchAssignments();
        // Periodic fallback refresh every minute
        const interval = setInterval(fetchAssignments, 60_000);
        return () => clearInterval(interval);
    }, [fetchAssignments]);

    // REAL-TIME: Automatically refresh when assignments change in the database
    useAssignmentsRealtime(fetchAssignments, !!user?.id);

    // Listen for custom assignment/timer events for immediate local refresh
    useEffect(() => {
        window.addEventListener("timer-started", fetchAssignments);
        window.addEventListener("timer-stopped", fetchAssignments);
        window.addEventListener("assignment-updated", fetchAssignments);
        
        return () => {
            window.removeEventListener("timer-started", fetchAssignments);
            window.removeEventListener("timer-stopped", fetchAssignments);
            window.removeEventListener("assignment-updated", fetchAssignments);
        };
    }, [fetchAssignments]);

    if (loading || pendingAssignments.length === 0) return null;

    // We repeat the text multiple times to create a seamless scrolling effect
    const repeatCount = 20;

    return (
        <div className="w-full bg-red-600 border-b border-red-700 h-9 flex items-center overflow-hidden">
            <div
                className="flex items-center gap-0 w-max"
                style={{ animation: `pending-marquee 25s linear infinite` }}
            >
                {Array.from({ length: repeatCount }).map((_, idx) => (
                    <span
                        key={idx}
                        className="inline-flex items-center px-10 text-sm font-bold text-white uppercase tracking-widest whitespace-nowrap"
                    >
                        {pendingAssignments.length} PENDING PROCESSES
                    </span>
                ))}
            </div>

            {/* Keyframe injection */}
            <style>{`
                @keyframes pending-marquee {
                    0%   { transform: translateX(0); }
                    100% { transform: translateX(-50%); }
                }
            `}</style>
        </div>
    );
}
