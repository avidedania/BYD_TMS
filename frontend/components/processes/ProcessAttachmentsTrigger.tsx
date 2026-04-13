"use client"

import { useCallback, useState } from "react"
import { Loader2, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import {
    fetchAggregatedProcessAttachments,
    getPublicAttachmentUrl,
    type AggregatedAttachmentItem,
    type FetchAggregatedOptions,
} from "@/lib/process-attachments"

type ProcessAttachmentsTriggerProps = {
    jobProcessId: string
    /** From API summary; when false, renders nothing */
    hasAttachments: boolean
    attachmentCount?: number
    className?: string
    /** Optional preloaded time entries (avoids duplicate fetch; Team work dialog path) */
    timeEntriesData?: FetchAggregatedOptions["timeEntriesData"]
    /** e.g. sm — icon size in list rows */
    size?: "sm" | "default"
}

const listCache = new Map<string, AggregatedAttachmentItem[]>()

export function ProcessAttachmentsTrigger({
    jobProcessId,
    hasAttachments,
    attachmentCount,
    className,
    timeEntriesData,
    size = "sm",
}: ProcessAttachmentsTriggerProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [items, setItems] = useState<AggregatedAttachmentItem[] | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(async () => {
        const cached = listCache.get(jobProcessId)
        if (cached) {
            setItems(cached)
            return
        }
        setLoading(true)
        setError(null)
        try {
            const list = await fetchAggregatedProcessAttachments(jobProcessId, {
                timeEntriesData,
            })
            listCache.set(jobProcessId, list)
            setItems(list)
        } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to load")
        } finally {
            setLoading(false)
        }
    }, [jobProcessId, timeEntriesData])

    if (!hasAttachments) {
        return null
    }

    const onOpenChange = (next: boolean) => {
        setOpen(next)
        if (next) {
            void load()
        }
    }

    const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5"
    const btnSize = size === "sm" ? "h-8 w-8" : "h-9 w-9"

    return (
        <div
            className={cn("inline-flex shrink-0", className)}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
        >
            <DropdownMenu open={open} onOpenChange={onOpenChange}>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={cn(btnSize, "text-muted-foreground hover:text-foreground")}
                        aria-label={
                            attachmentCount != null
                                ? `Attachments (${attachmentCount})`
                                : "Attachments"
                        }
                    >
                        <Paperclip className={iconSize} />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72 p-0" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenuLabel className="flex items-center gap-2 px-3 py-2">
                        <Paperclip className="h-4 w-4" />
                        Attachments
                        {attachmentCount != null ? (
                            <span className="text-muted-foreground font-normal">({attachmentCount})</span>
                        ) : null}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="my-0" />
                    {loading ? (
                        <div className="flex items-center justify-center py-8 text-muted-foreground">
                            <Loader2 className="h-6 w-6 animate-spin" />
                        </div>
                    ) : error ? (
                        <p className="px-3 py-4 text-sm text-destructive">{error}</p>
                    ) : items && items.length > 0 ? (
                        <ScrollArea className="max-h-64">
                            <div className="py-1">
                                {items.map((att) => {
                                    const href = getPublicAttachmentUrl(att.storage_path)
                                    return (
                                        <DropdownMenuItem key={att.id} asChild className="cursor-pointer">
                                            <a
                                                href={href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex flex-col items-start gap-0.5"
                                            >
                                                <span className="truncate w-full text-left font-medium">
                                                    {att.file_name}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] text-muted-foreground font-normal uppercase tracking-wider">
                                                        {att.source}
                                                    </span>
                                                    {att.job_process_name && att.source !== 'Process' && (
                                                        <span className="text-[10px] text-muted-foreground/60 truncate">
                                                            · {att.job_process_name}
                                                        </span>
                                                    )}
                                                </div>
                                            </a>
                                        </DropdownMenuItem>
                                    )
                                })}
                            </div>
                        </ScrollArea>
                    ) : (
                        <p className="px-3 py-4 text-sm text-muted-foreground">No attachments</p>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}
