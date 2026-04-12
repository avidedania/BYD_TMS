"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Download, Loader2, Calendar, Briefcase, FileText, Folder, ChevronDown, ChevronRight, Image, File, FileVideo, FileAudio, Building2 } from "lucide-react";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Client {
    id: string;
    full_name: string;
    company_name?: string;
}

interface Job {
    id: string;
    job_name: string;
    job_number: string;
    client_id: string;
}

interface AttachmentPreview {
    job_id: string;
    job_name: string;
    job_number: string;
    process_id: string;
    process_name: string;
    file_count: number;
    total_size: number;
}

interface AttachmentDetail {
    id: string;
    file_name: string;
    file_size: number;
    file_type?: string;
    storage_path: string;
    created_at: string;
    source: string;
}

export default function BulkDownloadPage() {
    const { toast } = useToast();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loadingJobs, setLoadingJobs] = useState(true);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [downloading, setDownloading] = useState(false);

    const [selectedClientId, setSelectedClientId] = useState<string>("all");
    const [selectedJobId, setSelectedJobId] = useState<string>("all");
    const [dateFrom, setDateFrom] = useState<string>("");
    const [dateTo, setDateTo] = useState<string>("");

    const [preview, setPreview] = useState<AttachmentPreview[]>([]);
    const [totalFiles, setTotalFiles] = useState(0);
    const [totalSize, setTotalSize] = useState(0);
    
    // Preview dialog state
    const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
    const [attachmentDetails, setAttachmentDetails] = useState<Record<string, AttachmentDetail[]>>({});
    const [loadingDetails, setLoadingDetails] = useState<Record<string, boolean>>({});

    // Fetch all clients and jobs
    useEffect(() => {
        const fetchClientsAndJobs = async () => {
            setLoadingJobs(true);
            try {
                // Fetch clients
                const clientRes = await fetch("/api/clients");
                const clientData = await clientRes.json();
                if (clientData.success) {
                    setClients(clientData.data || []);
                }

                // Fetch jobs
                const jobRes = await fetch("/api/jobs?limit=1000");
                const jobData = await jobRes.json();
                if (jobData.success) {
                    setJobs(jobData.data || []);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setLoadingJobs(false);
            }
        };
        fetchClientsAndJobs();
    }, []);

    // Fetch preview when filters change
    useEffect(() => {
        const fetchPreview = async () => {
            // At least one filter must be selected
            if (!dateFrom && !dateTo && selectedJobId === "all") {
                setPreview([]);
                setTotalFiles(0);
                setTotalSize(0);
                return;
            }

            setLoadingPreview(true);
            try {
                const params = new URLSearchParams();
                
                // Add date filters only if both are provided
                if (dateFrom && dateTo) {
                    params.append("date_from", dateFrom);
                    params.append("date_to", dateTo);
                }
                
                // Add job filter if selected
                if (selectedJobId !== "all") {
                    params.append("job_id", selectedJobId);
                }

                const res = await fetch(`/api/admin/attachments/preview?${params}`);
                const data = await res.json();
                if (data.success) {
                    setPreview(data.data || []);
                    setTotalFiles(data.total_files || 0);
                    setTotalSize(data.total_size || 0);
                } else {
                    toast({
                        title: "Error",
                        description: data.error || "Failed to fetch preview",
                        variant: "destructive",
                    });
                }
            } catch (error: any) {
                console.error("Error fetching preview:", error);
                toast({
                    title: "Error",
                    description: error.message || "Failed to fetch preview",
                    variant: "destructive",
                });
            } finally {
                setLoadingPreview(false);
            }
        };

        // Debounce preview fetch
        const timer = setTimeout(fetchPreview, 500);
        return () => clearTimeout(timer);
    }, [dateFrom, dateTo, selectedJobId, selectedClientId, toast]);

    const handleDownload = async () => {
        // At least one filter must be selected
        if (!dateFrom && !dateTo && selectedJobId === "all") {
            toast({
                title: "Validation Error",
                description: "Please select at least a job or date range",
                variant: "destructive",
            });
            return;
        }

        // If date range is selected, both dates are required
        if ((dateFrom && !dateTo) || (!dateFrom && dateTo)) {
            toast({
                title: "Validation Error",
                description: "Please select both start and end dates",
                variant: "destructive",
            });
            return;
        }

        if (totalFiles === 0) {
            toast({
                title: "No Files",
                description: "No attachments found for the selected filters",
                variant: "destructive",
            });
            return;
        }

        setDownloading(true);
        try {
            const params = new URLSearchParams();
            
            // Add date filters only if both are provided
            if (dateFrom && dateTo) {
                params.append("date_from", dateFrom);
                params.append("date_to", dateTo);
            }
            
            // Add job filter if selected
            if (selectedJobId !== "all") {
                params.append("job_id", selectedJobId);
            }

            const res = await fetch(`/api/admin/attachments/download?${params}`);
            
            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "Failed to download");
            }

            // Get filename from Content-Disposition header or generate one
            const contentDisposition = res.headers.get("Content-Disposition");
            let filename = "attachments.zip";
            
            if (contentDisposition) {
                // Try UTF-8 encoded filename first (filename*=UTF-8''encoded-name)
                const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/);
                if (utf8Match && utf8Match[1]) {
                    filename = decodeURIComponent(utf8Match[1]);
                } else {
                    // Try standard filename="name"
                    const standardMatch = contentDisposition.match(/filename="([^"]+)"/);
                    if (standardMatch && standardMatch[1]) {
                        filename = standardMatch[1];
                    } else {
                        // Try filename without quotes
                        const simpleMatch = contentDisposition.match(/filename=([^;]+)/);
                        if (simpleMatch && simpleMatch[1]) {
                            filename = simpleMatch[1].trim().replace(/^["']|["']$/g, '');
                        }
                    }
                }
            } else {
                // Generate filename based on filters if header is missing
                if (selectedJobId !== "all") {
                    const job = jobs.find(j => j.id === selectedJobId);
                    if (job) {
                        const jobName = job.job_number || job.job_name || "job";
                        filename = `attachments_${jobName.replace(/[^a-zA-Z0-9-_]/g, "_")}.zip`;
                    }
                } else if (dateFrom && dateTo) {
                    filename = `attachments_${dateFrom}_to_${dateTo}.zip`;
                }
            }

            // Clean filename - remove any trailing underscores or invalid characters
            filename = filename.trim().replace(/[_\s]+$/, '').replace(/[<>:"/\\|?*]/g, '_');
            
            // Ensure filename ends with .zip
            if (!filename.toLowerCase().endsWith('.zip')) {
                filename = `${filename.replace(/\.zip$/i, '')}.zip`;
            }

            // Create blob with proper MIME type
            const blob = await res.blob();
            const zipBlob = new Blob([blob], { type: 'application/zip' });
            const url = window.URL.createObjectURL(zipBlob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            // Clean up after a short delay
            setTimeout(() => {
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
            }, 100);

            toast({
                title: "Success",
                description: `Downloaded ${totalFiles} files (${formatFileSize(totalSize)})`,
            });
        } catch (error: any) {
            console.error("Error downloading:", error);
            toast({
                title: "Download Failed",
                description: error.message || "Failed to download attachments",
                variant: "destructive",
            });
        } finally {
            setDownloading(false);
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    };

    const getFileIcon = (fileType?: string, fileName?: string) => {
        if (!fileType && fileName) {
            const ext = fileName.split('.').pop()?.toLowerCase();
            if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return Image;
            if (ext === 'pdf') return FileText;
            if (['mp4', 'webm', 'mov'].includes(ext || '')) return FileVideo;
            if (['mp3', 'wav', 'ogg'].includes(ext || '')) return FileAudio;
            return File;
        }
        if (fileType?.startsWith('image/')) return Image;
        if (fileType === 'application/pdf') return FileText;
        if (fileType?.startsWith('video/')) return FileVideo;
        if (fileType?.startsWith('audio/')) return FileAudio;
        return File;
    };

    const handleFileClick = async (attachment: AttachmentDetail) => {
        try {
            // Get signed URL from API
            const res = await fetch(`/api/admin/attachments/file-url?storage_path=${encodeURIComponent(attachment.storage_path)}`);
            const data = await res.json();
            
            if (!data.success || !data.url) {
                throw new Error(data.error || "Failed to get file URL");
            }

            const url = data.url;
            
            // For images and PDFs, open in new tab
            // For other files, trigger download
            const isImage = attachment.file_type?.startsWith('image/') || 
                          ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(attachment.file_name.split('.').pop()?.toLowerCase() || '');
            const isPdf = attachment.file_type === 'application/pdf' || attachment.file_name.toLowerCase().endsWith('.pdf');
            
            if (isImage || isPdf) {
                window.open(url, '_blank');
            } else {
                // For other files, create a download link
                const a = document.createElement('a');
                a.href = url;
                a.download = attachment.file_name;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }
        } catch (error: any) {
            console.error("Error opening file:", error);
            toast({
                title: "Error",
                description: error.message || "Failed to open file",
                variant: "destructive",
            });
        }
    };

    const toggleExpand = async (jobId: string, processId: string) => {
        const key = `${jobId}-${processId}`;
        const isExpanded = expandedItems.has(key);

        if (isExpanded) {
            // Collapse
            setExpandedItems(prev => {
                const newSet = new Set(prev);
                newSet.delete(key);
                return newSet;
            });
        } else {
            // Expand - fetch attachments
            setExpandedItems(prev => new Set(prev).add(key));
            
            // If not already loaded, fetch details
            if (!attachmentDetails[key]) {
                setLoadingDetails(prev => ({ ...prev, [key]: true }));
                try {
                    const params = new URLSearchParams({
                        job_id: jobId,
                        process_id: processId,
                    });
                    if (dateFrom && dateTo) {
                        params.append("date_from", dateFrom);
                        params.append("date_to", dateTo);
                    }

                    const res = await fetch(`/api/admin/attachments/details?${params}`);
                    const data = await res.json();
                    if (data.success) {
                        setAttachmentDetails(prev => ({
                            ...prev,
                            [key]: data.data || []
                        }));
                    }
                } catch (error: any) {
                    console.error("Error fetching attachment details:", error);
                    toast({
                        title: "Error",
                        description: error.message || "Failed to fetch attachment details",
                        variant: "destructive",
                    });
                } finally {
                    setLoadingDetails(prev => ({ ...prev, [key]: false }));
                }
            }
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Bulk Download Attachments</h1>
                <p className="text-muted-foreground mt-2">
                    Download attachments in bulk with filters. Files will be organized by job and process in ZIP folders.
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Filters Card */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Folder className="h-5 w-5" />
                            Filters
                        </CardTitle>
                        <CardDescription>
                            Select filters to download attachments
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Client Filter */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Building2 className="h-4 w-4" />
                                Client (Optional)
                            </Label>
                            <Select
                                value={selectedClientId}
                                onValueChange={(value) => {
                                    setSelectedClientId(value);
                                    setSelectedJobId("all");
                                }}
                                disabled={loadingJobs}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select client (optional)" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Clients</SelectItem>
                                    {clients.map((client) => (
                                        <SelectItem key={client.id} value={client.id}>
                                            {client.company_name || client.full_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                Leave as "All Clients" to include all clients
                            </p>
                        </div>

                        {/* Job Filter */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Briefcase className="h-4 w-4" />
                                Job Name/Number (Optional)
                            </Label>
                            <Select
                                value={selectedJobId}
                                onValueChange={setSelectedJobId}
                                disabled={loadingJobs}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select job (optional)" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Jobs</SelectItem>
                                    {jobs
                                        .filter(job => selectedClientId === "all" || job.client_id === selectedClientId)
                                        .map((job) => (
                                            <SelectItem key={job.id} value={job.id}>
                                                {job.job_number ? `${job.job_number} - ${job.job_name}` : job.job_name}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                Leave as "All Jobs" to download from all jobs
                            </p>
                        </div>

                        {/* Date Range */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                                <Calendar className="h-4 w-4" />
                                Date Range (Optional)
                            </Label>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <Label className="text-xs">From</Label>
                                    <input
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="w-full px-3 py-2 border rounded-md text-sm"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">To</Label>
                                    <input
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        className="w-full px-3 py-2 border rounded-md text-sm"
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Leave empty to download all attachments (if job is selected)
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Preview Card */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5" />
                            Preview Summary
                        </CardTitle>
                        <CardDescription>
                            Preview of attachments that will be downloaded
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {loadingPreview ? (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : (dateFrom && dateTo) || selectedJobId !== "all" ? (
                            <>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-orange-50 to-orange-50/50 dark:from-orange-950/30 dark:to-orange-950/10 rounded-lg border border-orange-100 dark:border-orange-900/50">
                                        <span className="text-sm font-medium text-orange-900 dark:text-orange-200">Total Files</span>
                                        <Badge className="text-lg px-3 py-1 bg-orange-200 text-orange-900 dark:bg-orange-900/60 dark:text-orange-100 hover:bg-orange-300 dark:hover:bg-orange-800">
                                            {totalFiles}
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-cyan-50 to-cyan-50/50 dark:from-cyan-950/30 dark:to-cyan-950/10 rounded-lg border border-cyan-100 dark:border-cyan-900/50">
                                        <span className="text-sm font-medium text-cyan-900 dark:text-cyan-200">Total Size</span>
                                        <Badge className="text-lg px-3 py-1 bg-cyan-200 text-cyan-900 dark:bg-cyan-900/60 dark:text-cyan-100 hover:bg-cyan-300 dark:hover:bg-cyan-800">
                                            {formatFileSize(totalSize)}
                                        </Badge>
                                    </div>
                                    {(dateFrom && dateTo) && (
                                        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                                            <span className="text-sm font-medium">Date Range</span>
                                            <span className="text-sm text-muted-foreground">
                                                {format(new Date(dateFrom), "MMM d")} - {format(new Date(dateTo), "MMM d, yyyy")}
                                            </span>
                                        </div>
                                    )}
                                    {selectedJobId !== "all" && (
                                        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                                            <span className="text-sm font-medium">Selected Job</span>
                                            <span className="text-sm text-muted-foreground">
                                                {(() => {
                                                    const job = jobs.find(j => j.id === selectedJobId);
                                                    return job ? (job.job_number ? `${job.job_number} - ${job.job_name}` : job.job_name) : "All Jobs";
                                                })()}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {preview.length > 0 && (
                                    <div className="space-y-2">
                                        <Label className="text-xs text-muted-foreground">Breakdown by Job/Process</Label>
                                        <ScrollArea className="max-h-[300px]">
                                            <div className="space-y-1">
                                                {preview.map((item, idx) => {
                                                    const key = `${item.job_id}-${item.process_id}`;
                                                    const isExpanded = expandedItems.has(key);
                                                    const attachments = attachmentDetails[key] || [];
                                                    const isLoading = loadingDetails[key];

                                                    return (
                                                        <div
                                                            key={idx}
                                                            className="border rounded-lg overflow-hidden"
                                                        >
                                                            <button
                                                                onClick={() => toggleExpand(item.job_id, item.process_id)}
                                                                className="w-full flex items-center justify-between p-2 bg-background hover:bg-muted/50 transition-colors text-left"
                                                            >
                                                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                                                    {isExpanded ? (
                                                                        <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                                    ) : (
                                                                        <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                                    )}
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className="text-xs font-medium truncate">
                                                                            {item.job_number ? `${item.job_number} - ${item.job_name}` : item.job_name}
                                                                        </p>
                                                                        <p className="text-xs text-muted-foreground truncate">{item.process_name}</p>
                                                                    </div>
                                                                </div>
                                                                <Badge variant="outline" className="text-xs ml-2 flex-shrink-0">
                                                                    {item.file_count} files
                                                                </Badge>
                                                            </button>
                                                            
                                                            {isExpanded && (
                                                                <div className="border-t bg-muted/30 p-2">
                                                                    {isLoading ? (
                                                                        <div className="flex items-center justify-center py-4">
                                                                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                                                        </div>
                                                                    ) : attachments.length === 0 ? (
                                                                        <p className="text-xs text-muted-foreground text-center py-2">No attachments found</p>
                                                                    ) : (
                                                                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                                                                            {attachments.map((att, attIdx) => {
                                                                                const Icon = getFileIcon(att.file_type, att.file_name);
                                                                                return (
                                                                                    <div
                                                                                        key={attIdx}
                                                                                        onClick={() => handleFileClick(att)}
                                                                                        className="flex items-center gap-2 p-2 bg-background rounded text-xs hover:bg-muted/50 transition-colors cursor-pointer group"
                                                                                        title="Click to open file"
                                                                                    >
                                                                                        <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                                                                                            <Icon className="h-3 w-3 text-primary" />
                                                                                        </div>
                                                                                        <div className="flex-1 min-w-0">
                                                                                            <p className="font-medium truncate group-hover:text-primary transition-colors">{att.file_name}</p>
                                                                                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                                                                                {att.file_size > 0 && (
                                                                                                    <>
                                                                                                        <span>{formatFileSize(att.file_size)}</span>
                                                                                                        <span>•</span>
                                                                                                    </>
                                                                                                )}
                                                                                                <span>{format(new Date(att.created_at), "MMM d, yyyy")}</span>
                                                                                                {att.source && (
                                                                                                    <>
                                                                                                        <span>•</span>
                                                                                                        <Badge variant="outline" className="text-[10px] px-1 py-0">
                                                                                                            {att.source}
                                                                                                        </Badge>
                                                                                                    </>
                                                                                                )}
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                );
                                                                            })}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </ScrollArea>
                                    </div>
                                )}

                                <Button
                                    onClick={handleDownload}
                                    disabled={downloading || totalFiles === 0}
                                    className="w-full"
                                    size="lg"
                                >
                                    {downloading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Preparing Download...
                                        </>
                                    ) : (
                                        <>
                                            <Download className="mr-2 h-4 w-4" />
                                            Download All ({totalFiles} files)
                                        </>
                                    )}
                                </Button>
                            </>
                        ) : (
                            <div className="text-center py-8 text-muted-foreground">
                                <Folder className="h-10 w-10 mx-auto mb-2 opacity-30" />
                                <p className="text-sm">Select at least a job or date range to preview attachments</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
