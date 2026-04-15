
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";

const processSchema = z.object({
    name: z.string().min(1, "Process name is required"),
    description: z.string().optional(),
    sequence_number: z.coerce.number().min(1, "Sequence number must be at least 1"),
    hourly_rate: z.coerce.number().nonnegative("Hourly rate must be non-negative").default(0),
    is_active: z.boolean().default(true),
});

interface AddEditProcessDialogProps {
    open: boolean;
    onClose: () => void;
    process?: any; // If provided, we are in edit mode
    onProcessSaved: () => void;
    nextSequenceNumber?: number;
}

export function AddEditProcessDialog({ open, onClose, process, onProcessSaved, nextSequenceNumber = 1 }: AddEditProcessDialogProps) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);

    const form = useForm<any>({
        resolver: zodResolver(processSchema),
        defaultValues: {
            name: "",
            description: "",
            sequence_number: nextSequenceNumber,
            hourly_rate: 0,
            is_active: true,
        },
    });

    useEffect(() => {
        if (open) {
            if (process) {
                form.reset({
                    name: process.name,
                    description: process.description || "",
                    sequence_number: process.sequence_number,
                    hourly_rate: process.hourly_rate || 0,
                    is_active: process.is_active,
                });
            } else {
                form.reset({
                    name: "",
                    description: "",
                    sequence_number: nextSequenceNumber,
                    hourly_rate: 0,
                    is_active: true,
                });
            }
        }
    }, [open, process, form, nextSequenceNumber]);

    const handleSubmit = async (values: z.infer<typeof processSchema>) => {
        setLoading(true);
        try {
            const url = process ? '/api/processes' : '/api/processes';
            const method = process ? 'PUT' : 'POST';
            const body = process ? { ...values, id: process.id } : values;

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: "Success",
                    description: `Process ${process ? "updated" : "created"} successfully`,
                });
                onProcessSaved();
                onClose();
            } else {
                throw new Error(data.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || `Failed to ${process ? "update" : "create"} process`,
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>{process ? "Edit Process" : "Add New Process"}</DialogTitle>
                    <DialogDescription>
                        {process ? "Update the details of the existing process." : "Create a new workflow process for tasks."}
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Process Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g. Initial Consultation" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Description</FormLabel>
                                    <FormControl>
                                        <Textarea placeholder="Brief description of this process step..." {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="hourly_rate"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Hourly Rate ($)</FormLabel>
                                    <FormControl>
                                        <Input 
                                            type="number" 
                                            step="0.01" 
                                            min="0" 
                                            placeholder="0.00"
                                            {...field} 
                                            onChange={e => field.onChange(parseFloat(e.target.value) || 0)} 
                                        />
                                    </FormControl>
                                    <FormDescription>Hourly rate for this process (e.g., Design: $50/hr, Copywriting: $40/hr)</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="flex gap-4">
                            <FormField
                                control={form.control}
                                name="sequence_number"
                                render={({ field }) => (
                                    <FormItem className="flex-1">
                                        <FormLabel>Sequence Number</FormLabel>
                                        <FormControl>
                                            <Input 
                                                type="number" 
                                                min="1" 
                                                {...field} 
                                                onChange={e => field.onChange(Math.max(1, parseInt(e.target.value) || 1))} 
                                            />
                                        </FormControl>
                                        <FormDescription>Order in the process workflow.</FormDescription>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="is_active"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col justify-end pb-2">
                                        <div className="flex items-center space-x-2">
                                            <FormControl>
                                                <Switch
                                                    checked={field.value}
                                                    onCheckedChange={field.onChange}
                                                />
                                            </FormControl>
                                            <FormLabel className="font-normal cursor-pointer">
                                                Active Status
                                            </FormLabel>
                                        </div>
                                    </FormItem>
                                )}
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={loading}>
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {process ? "Save Changes" : "Create Process"}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
