"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2, Circle } from "lucide-react";

interface Subtask {
    id: string;
    title: string;
    is_completed: boolean;
}

interface SelectSubtaskDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: (subtaskId: string) => void;
    subtasks: Subtask[];
    taskName: string;
}

export function SelectSubtaskDialog({
    open,
    onClose,
    onConfirm,
    subtasks,
    taskName,
}: SelectSubtaskDialogProps) {
    const [selectedSubtaskId, setSelectedSubtaskId] = useState<string>("");

    const handleConfirm = () => {
        if (selectedSubtaskId) {
            onConfirm(selectedSubtaskId);
            setSelectedSubtaskId("");
        }
    };

    const handleClose = () => {
        setSelectedSubtaskId("");
        onClose();
    };

    // Filter out completed subtasks
    const availableSubtasks = subtasks.filter(st => !st.is_completed);

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Select Subtask</DialogTitle>
                    <DialogDescription>
                        <span className="block font-medium text-foreground mb-2">{taskName}</span>
                        Choose which subtask you'll be working on. Time will be tracked for the selected subtask.
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4">
                    {availableSubtasks.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                            All subtasks are completed! You can track time directly on the task.
                        </p>
                    ) : (
                        <>
                            <Label className="mb-3 block">Available Subtasks</Label>
                            <RadioGroup value={selectedSubtaskId} onValueChange={setSelectedSubtaskId}>
                                <div className="space-y-3">
                                    {availableSubtasks.map((subtask) => (
                                        <div
                                            key={subtask.id}
                                            className="flex items-start space-x-3 rounded-lg border p-3 hover:bg-accent cursor-pointer"
                                            onClick={() => setSelectedSubtaskId(subtask.id)}
                                        >
                                            <RadioGroupItem value={subtask.id} id={subtask.id} className="mt-0.5" />
                                            <label
                                                htmlFor={subtask.id}
                                                className="flex-1 cursor-pointer"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <Circle className="h-4 w-4 text-muted-foreground" />
                                                    <span className="text-sm font-medium">{subtask.title}</span>
                                                </div>
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </RadioGroup>
                        </>
                    )}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={handleClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={handleConfirm}
                        disabled={!selectedSubtaskId}
                    >
                        Start Timer
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
