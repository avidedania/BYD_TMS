
"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Loader2 } from "lucide-react";

interface Process {
    id: string;
    name: string;
    sequence_order?: number;
}

interface SelectProcessDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: (processId: string) => void;
    processes: Process[];
    loading?: boolean;
}

export function SelectProcessDialog({ open, onClose, onConfirm, processes, loading }: SelectProcessDialogProps) {
    const [selectedProcessId, setSelectedProcessId] = useState<string>("");

    const handleConfirm = () => {
        if (selectedProcessId) {
            onConfirm(selectedProcessId);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Select Process</DialogTitle>
                    <DialogDescription>
                        This task has multiple processes. Please select the one you are working on.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    <RadioGroup
                        value={selectedProcessId}
                        onValueChange={setSelectedProcessId}
                        className="gap-4"
                    >
                        {processes
                            .sort((a, b) => (a.sequence_order || 0) - (b.sequence_order || 0))
                            .map((process) => (
                                <div key={process.id} className="flex items-center space-x-2 border p-3 rounded-md hover:bg-muted/50 cursor-pointer" onClick={() => setSelectedProcessId(process.id)}>
                                    <RadioGroupItem value={process.id} id={process.id} />
                                    <Label htmlFor={process.id} className="flex-1 cursor-pointer font-medium">
                                        {process.sequence_order ? `${process.sequence_order}. ` : ''}{process.name}
                                    </Label>
                                </div>
                            ))}
                    </RadioGroup>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleConfirm} disabled={!selectedProcessId || loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Start Timer
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
