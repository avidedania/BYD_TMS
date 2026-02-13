
"use client";

import { useState, useEffect } from "react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface AssignmentProgressSliderProps {
    assignmentId: string;
    initialProgress: number; // 0-100
    onUpdate?: (newProgress: number) => void;
    readonly?: boolean;
}

export function AssignmentProgressSlider({
    assignmentId,
    initialProgress,
    onUpdate,
    readonly = false
}: AssignmentProgressSliderProps) {
    const [progress, setProgress] = useState(initialProgress);
    const [saving, setSaving] = useState(false);
    const [hasChanged, setHasChanged] = useState(false);

    useEffect(() => {
        setProgress(initialProgress);
    }, [initialProgress]);

    const handleValueChange = (value: number[]) => {
        if (readonly) return;
        setProgress(value[0]);
        setHasChanged(true);
    };

    const handleSave = async () => {
        if (!assignmentId) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/job-processes/${assignmentId}/progress`, { // Note: API route needs to match assignment update
                // Wait, I created /api/job-processes/[id]/progress but that was for JOB PROCESS progress or ASSIGNMENT progress?
                // The API I created was `app/api/job-processes/[id]/progress/route.ts` which updates assignment based on `process_id` in path?
                // Let's check the API implementation.
                // It was: POST /api/job-processes/[id]/progress. content: { progress }. 
                // And it updates `job_process_assignments` where `job_process_id` = id and `contributor_id` = current_user.
                // So the `assignmentId` prop passed here might actually be the `processId`?
                // Let's verify API. 
                // "app/api/job-processes/[id]/progress/route.ts"
                // const { id } = params; // This is job_process_id
                // const { progress } = body;
                // Update ... .eq('job_process_id', id).eq('contributor_id', user.id)
                // So yes, I should pass the `processId` as `assignmentId` here. I'll rename prop to `processId` for clarity.
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ progress })
            });

            const data = await res.json();
            if (data.success) {
                toast.success("Progress updated");
                setHasChanged(false);
                if (onUpdate) onUpdate(progress);
            } else {
                toast.error(data.error || "Failed to update progress");
            }
        } catch (error) {
            console.error("Error updating progress:", error);
            toast.error("Failed to update progress");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex items-center gap-4 w-full max-w-xs">
            <Slider
                value={[progress]}
                max={100}
                step={5}
                onValueChange={handleValueChange}
                disabled={readonly || saving}
                className="flex-1"
            />
            <span className="text-sm font-medium w-9 text-right">{progress}%</span>
            {!readonly && hasChanged && (
                <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={saving}
                    variant="outline"
                    className="h-7 px-2"
                >
                    {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : "Save"}
                </Button>
            )}
        </div>
    );
}
