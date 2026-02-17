import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const job_id = searchParams.get("job_id");
        const date_from = searchParams.get("date_from");
        const date_to = searchParams.get("date_to");

        // At least one filter must be provided
        if (!job_id && (!date_from || !date_to)) {
            return NextResponse.json(
                { success: false, error: "Please provide at least a job_id or both date_from and date_to" },
                { status: 400 }
            );
        }

        // If dates are provided, both must be present
        if ((date_from && !date_to) || (!date_from && date_to)) {
            return NextResponse.json(
                { success: false, error: "Both date_from and date_to are required when filtering by date" },
                { status: 400 }
            );
        }

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false,
                },
            }
        );

        // Parse dates if provided
        let fromDate: Date | null = null;
        let toDate: Date | null = null;
        if (date_from && date_to) {
            fromDate = new Date(date_from);
            toDate = new Date(date_to);
            toDate.setHours(23, 59, 59, 999); // Include entire end date
        }

        const attachments: any[] = [];

        // 1. Fetch direct attachments from attachments table
        let attachmentsQuery = supabase
            .from("attachments")
            .select(`
                id,
                file_name,
                file_size,
                storage_path,
                created_at,
                job_id,
                job_process_id,
                job:jobs!attachments_job_id_fkey(
                    id,
                    job_name,
                    job_number,
                    client_id
                ),
                job_process:job_processes!attachments_job_process_id_fkey(
                    id,
                    process:processes(name)
                )
            `);

        // Apply date filter if provided
        if (fromDate && toDate) {
            attachmentsQuery = attachmentsQuery
                .gte("created_at", fromDate.toISOString())
                .lte("created_at", toDate.toISOString());
        }

        // Apply job filter if provided
        if (job_id) {
            attachmentsQuery = attachmentsQuery.eq("job_id", job_id);
        }

        const { data: directAttachments, error: attError } = await attachmentsQuery;

        if (attError) {
            console.error("Error fetching direct attachments:", attError);
        } else if (directAttachments) {
            directAttachments.forEach((att: any) => {
                if (att.job && att.job_process?.process) {
                    attachments.push({
                        id: att.id,
                        file_name: att.file_name,
                        file_size: att.file_size || 0,
                        storage_path: att.storage_path,
                        job_id: att.job.id,
                        job_name: att.job.job_name,
                        job_number: att.job.job_number || "",
                        process_id: att.job_process.id,
                        process_name: att.job_process.process.name,
                        source: "direct",
                        created_at: att.created_at,
                    });
                }
            });
        }

        // 2. Fetch attachments from time entries
        let timeEntriesQuery = supabase
            .from("time_entries")
            .select(`
                id,
                attachments,
                start_time,
                end_time,
                job_process_assignment:job_process_assignments(
                    job_process:job_processes(
                        id,
                        process:processes(name),
                        job:jobs(
                            id,
                            job_name,
                            job_number,
                            client_id
                        )
                    )
                )
            `)
            .not("attachments", "is", null);

        // Apply date filter if provided
        if (fromDate && toDate) {
            timeEntriesQuery = timeEntriesQuery
                .gte("start_time", fromDate.toISOString())
                .lte("start_time", toDate.toISOString());
        }

        // Apply job filter if provided
        if (job_id) {
            timeEntriesQuery = timeEntriesQuery.eq("job_process_assignment.job_process.job.id", job_id);
        }

        const { data: timeEntries, error: timeError } = await timeEntriesQuery;

        if (timeError) {
            console.error("Error fetching time entry attachments:", timeError);
        } else if (timeEntries) {
            timeEntries.forEach((entry: any) => {
                const jp = entry.job_process_assignment?.job_process;
                if (jp && Array.isArray(entry.attachments)) {
                    entry.attachments.forEach((path: string, idx: number) => {
                        const fileName = path.split("/").pop() || `attachment-${idx}`;
                        attachments.push({
                            id: `time-${entry.id}-${idx}`,
                            file_name: fileName,
                            file_size: 0, // Size not stored in time entries
                            storage_path: path,
                            job_id: jp.job?.id,
                            job_name: jp.job?.job_name || "",
                            job_number: jp.job?.job_number || "",
                            process_id: jp.id,
                            process_name: jp.process?.name || "",
                            source: "time_entry",
                            created_at: entry.end_time || entry.start_time,
                        });
                    });
                }
            });
        }

        // 3. Fetch completion attachments from assignments
        let assignmentsQuery = supabase
            .from("job_process_assignments")
            .select(`
                id,
                completion_attachments,
                completed_at,
                updated_at,
                job_process:job_processes(
                    id,
                    process:processes(name),
                    job:jobs(
                        id,
                        job_name,
                        job_number,
                        client_id
                    )
                )
            `)
            .not("completion_attachments", "is", null);

        // Apply job filter if provided
        if (job_id) {
            assignmentsQuery = assignmentsQuery.eq("job_process.job.id", job_id);
        }

        const { data: assignments, error: assignError } = await assignmentsQuery;

        if (assignError) {
            console.error("Error fetching completion attachments:", assignError);
        } else if (assignments) {
            assignments.forEach((assignment: any) => {
                const jp = assignment.job_process;
                const completedDate = assignment.completed_at || assignment.updated_at;
                if (jp && completedDate) {
                    // If date filter is provided, check date range
                    // If no date filter, include all completion attachments
                    let includeAttachment = true;
                    if (fromDate && toDate) {
                        const compDate = new Date(completedDate);
                        includeAttachment = compDate >= fromDate && compDate <= toDate;
                    }

                    if (includeAttachment && Array.isArray(assignment.completion_attachments)) {
                        assignment.completion_attachments.forEach((path: string, idx: number) => {
                            const fileName = path.split("/").pop() || `attachment-${idx}`;
                            attachments.push({
                                id: `completion-${assignment.id}-${idx}`,
                                file_name: fileName,
                                file_size: 0,
                                storage_path: path,
                                job_id: jp.job?.id,
                                job_name: jp.job?.job_name || "",
                                job_number: jp.job?.job_number || "",
                                process_id: jp.id,
                                process_name: jp.process?.name || "",
                                source: "completion",
                                created_at: completedDate,
                            });
                        });
                    }
                }
            });
        }

        // Remove duplicates by storage_path
        const uniqueAttachments = attachments.filter(
            (att, index, self) => index === self.findIndex((a) => a.storage_path === att.storage_path)
        );

        // Group by job and process for preview
        const grouped: Record<string, AttachmentPreview> = {};
        let totalFiles = 0;
        let totalSize = 0;

        uniqueAttachments.forEach((att) => {
            const key = `${att.job_id}-${att.process_id}`;
            if (!grouped[key]) {
                grouped[key] = {
                    job_id: att.job_id,
                    job_name: att.job_name,
                    job_number: att.job_number,
                    process_id: att.process_id,
                    process_name: att.process_name,
                    file_count: 0,
                    total_size: 0,
                };
            }
            grouped[key].file_count++;
            grouped[key].total_size += att.file_size;
            totalFiles++;
            totalSize += att.file_size;
        });

        return NextResponse.json({
            success: true,
            data: Object.values(grouped),
            total_files: totalFiles,
            total_size: totalSize,
        });
    } catch (error: any) {
        console.error("Error in preview endpoint:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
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
