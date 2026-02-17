import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const job_id = searchParams.get("job_id");
        const process_id = searchParams.get("process_id");
        const date_from = searchParams.get("date_from");
        const date_to = searchParams.get("date_to");

        if (!job_id || !process_id) {
            return NextResponse.json(
                { success: false, error: "job_id and process_id are required" },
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
            toDate.setHours(23, 59, 59, 999);
        }

        const attachments: any[] = [];

        // 1. Fetch direct attachments from attachments table
        let attachmentsQuery = supabase
            .from("attachments")
            .select(`
                id,
                file_name,
                file_size,
                file_type,
                storage_path,
                created_at,
                job_id,
                job_process_id
            `)
            .eq("job_id", job_id)
            .eq("job_process_id", process_id);

        // Apply date filter if provided
        if (fromDate && toDate) {
            attachmentsQuery = attachmentsQuery
                .gte("created_at", fromDate.toISOString())
                .lte("created_at", toDate.toISOString());
        }

        const { data: directAttachments } = await attachmentsQuery;

        if (directAttachments) {
            directAttachments.forEach((att: any) => {
                attachments.push({
                    id: att.id,
                    file_name: att.file_name,
                    file_size: att.file_size || 0,
                    file_type: att.file_type,
                    storage_path: att.storage_path,
                    created_at: att.created_at,
                    source: "Process",
                });
            });
        }

        // 2. Fetch attachments from time entries for this process
        // First, get assignments for this job/process
        const { data: assignmentsForProcess } = await supabase
            .from("job_process_assignments")
            .select("id")
            .eq("job_process_id", process_id);

        const assignmentIds = assignmentsForProcess?.map(a => a.id) || [];

        if (assignmentIds.length > 0) {
            let timeEntriesQuery = supabase
                .from("time_entries")
                .select(`
                    id,
                    attachments,
                    start_time,
                    end_time,
                    job_process_assignment_id
                `)
                .in("job_process_assignment_id", assignmentIds)
                .not("attachments", "is", null);

            // Apply date filter if provided
            if (fromDate && toDate) {
                timeEntriesQuery = timeEntriesQuery
                    .gte("start_time", fromDate.toISOString())
                    .lte("start_time", toDate.toISOString());
            }

            const { data: timeEntries } = await timeEntriesQuery;

            if (timeEntries) {
                timeEntries.forEach((entry: any) => {
                    if (Array.isArray(entry.attachments)) {
                        entry.attachments.forEach((path: string, idx: number) => {
                            const fileName = path.split("/").pop() || `attachment-${idx}`;
                            attachments.push({
                                id: `time-${entry.id}-${idx}`,
                                file_name: fileName,
                                file_size: 0,
                                file_type: undefined,
                                storage_path: path,
                                created_at: entry.end_time || entry.start_time,
                                source: "Time Log",
                            });
                        });
                    }
                });
            }
        }

        // 3. Fetch completion attachments from assignments for this process
        let assignmentsQuery = supabase
            .from("job_process_assignments")
            .select(`
                id,
                completion_attachments,
                completed_at,
                updated_at,
                job_process_id
            `)
            .eq("job_process_id", process_id)
            .not("completion_attachments", "is", null);

        const { data: assignments } = await assignmentsQuery;

        if (assignments) {
            assignments.forEach((assignment: any) => {
                const completedDate = assignment.completed_at || assignment.updated_at;
                if (completedDate) {
                    // If date filter is provided, check date range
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
                                file_type: undefined,
                                storage_path: path,
                                created_at: completedDate,
                                source: "Completion",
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

        // Sort by created_at descending
        uniqueAttachments.sort((a, b) => {
            const dateA = new Date(a.created_at).getTime();
            const dateB = new Date(b.created_at).getTime();
            return dateB - dateA;
        });

        return NextResponse.json({
            success: true,
            data: uniqueAttachments,
        });
    } catch (error: any) {
        console.error("Error in details endpoint:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
