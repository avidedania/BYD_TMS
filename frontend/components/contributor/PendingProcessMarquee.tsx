"use client";

import { useState, useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";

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

    useEffect(() => {
        const fetchAssignments = async () => {
            if (!user?.id) { setLoading(false); return; }
            try {
                const res = await fetch(`/api/job-process-assignments`);
                const data = await res.json();
                if (data.success && data.data) {
                    const pending = data.data.filter((a: any) => a.status === "pending");
                    setPendingAssignments(pending);
                }
            } catch (error) {
                console.error("Error fetching assignments for marquee:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAssignments();
        const interval = setInterval(fetchAssignments, 60_000);
        return () => clearInterval(interval);
    }, [user?.id]);

    // Listen for assignment/timer events to refresh
    useEffect(() => {
        const refresh = () => {
            if (!user?.id) return;
            fetch(`/api/job-process-assignments`)
                .then(r => r.json())
                .then(data => {
                    if (data.success && data.data) {
                        setPendingAssignments(data.data.filter((a: any) => a.status === "pending"));
                    }
                })
                .catch(() => {});
        };

        window.addEventListener("timer-started", refresh);
        window.addEventListener("timer-stopped", refresh);
        return () => {
            window.removeEventListener("timer-started", refresh);
            window.removeEventListener("timer-stopped", refresh);
        };
    }, [user?.id]);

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
