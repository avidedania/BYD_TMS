import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import archiver from "archiver";
import { Readable, PassThrough } from "stream";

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
            toDate.setHours(23, 59, 59, 999);
        }

        const attachments: any[] = [];

        // 1. Fetch direct attachments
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

        const { data: directAttachments } = await attachmentsQuery;

        if (directAttachments) {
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

        const { data: timeEntries } = await timeEntriesQuery;

        if (timeEntries) {
            timeEntries.forEach((entry: any) => {
                const jp = entry.job_process_assignment?.job_process;
                if (jp && Array.isArray(entry.attachments)) {
                    entry.attachments.forEach((path: string, idx: number) => {
                        const fileName = path.split("/").pop() || `attachment-${idx}`;
                        attachments.push({
                            id: `time-${entry.id}-${idx}`,
                            file_name: fileName,
                            file_size: 0,
                            storage_path: path,
                            job_id: jp.job?.id,
                            job_name: jp.job?.job_name || "",
                            job_number: jp.job?.job_number || "",
                            process_id: jp.id,
                            process_name: jp.process?.name || "",
                            source: "time_entry",
                        });
                    });
                }
            });
        }

        // 3. Fetch completion attachments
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

        const { data: assignments } = await assignmentsQuery;

        if (assignments) {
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
                            });
                        });
                    }
                }
            });
        }

        // Remove duplicates
        const uniqueAttachments = attachments.filter(
            (att, index, self) => index === self.findIndex((a) => a.storage_path === att.storage_path)
        );

        if (uniqueAttachments.length === 0) {
            return NextResponse.json(
                { success: false, error: "No attachments found for the selected filters" },
                { status: 404 }
            );
        }

        // Create ZIP archive
        const archive = archiver("zip", {
            zlib: { level: 9 }, // Maximum compression
        });

        // Set up response headers
        let filename = "attachments.zip";
        if (date_from && date_to) {
            filename = `attachments_${date_from}_to_${date_to}.zip`;
        } else if (job_id) {
            const job = uniqueAttachments[0];
            if (job) {
                const jobName = job.job_number || job.job_name || "job";
                filename = `attachments_${jobName.replace(/[^a-zA-Z0-9-_]/g, "_")}.zip`;
            }
        }
        
        // Ensure filename ends with .zip
        if (!filename.toLowerCase().endsWith('.zip')) {
            filename = `${filename}.zip`;
        }
        
        const headers = new Headers();
        headers.set("Content-Type", "application/zip");
        headers.set("Content-Disposition", `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);

        // Create a PassThrough stream to convert Node stream to Web stream
        const passThrough = new PassThrough();

        // Pipe archive to passThrough
        archive.pipe(passThrough);

        // Handle archive events
        archive.on("error", (err) => {
            console.error("Archive error:", err);
            passThrough.destroy(err);
        });

        // Convert Node stream to Web ReadableStream
        const stream = new ReadableStream({
            start(controller) {
                passThrough.on("data", (chunk) => {
                    controller.enqueue(new Uint8Array(chunk));
                });

                passThrough.on("end", () => {
                    controller.close();
                });

                passThrough.on("error", (err) => {
                    controller.error(err);
                });
            },
            cancel() {
                passThrough.destroy();
            },
        });

        // Process files asynchronously
        (async () => {
            try {
                // Download and add files to ZIP
                for (const att of uniqueAttachments) {
                    try {
                        // Sanitize folder and file names
                        const jobFolder = att.job_number 
                            ? `${att.job_number.replace(/[^a-zA-Z0-9-_]/g, "_")}`
                            : `JOB-${att.job_id.substring(0, 8)}`;
                        const processFolder = att.process_name.replace(/[^a-zA-Z0-9-_]/g, "_");
                        const safeFileName = att.file_name.replace(/[^a-zA-Z0-9-_.]/g, "_");
                        
                        // Create file path in ZIP: JobNumber/ProcessName/FileName
                        const zipPath = `${jobFolder}/${processFolder}/${safeFileName}`;

                        // Download file from Supabase storage
                        // Try different buckets
                        let fileData: Blob | null = null;
                        const buckets = ["attachments", "task-attachments"];
                        
                        for (const bucket of buckets) {
                            try {
                                const { data, error } = await supabase.storage
                                    .from(bucket)
                                    .download(att.storage_path);
                                
                                if (!error && data) {
                                    fileData = data;
                                    break;
                                }
                            } catch (e) {
                                // Try next bucket
                                continue;
                            }
                        }

                        if (fileData) {
                            // Convert Blob to Buffer
                            const arrayBuffer = await fileData.arrayBuffer();
                            const buffer = Buffer.from(arrayBuffer);
                            
                            // Add file to ZIP
                            archive.append(buffer, { name: zipPath });
                        } else {
                            console.warn(`Could not download file: ${att.storage_path}`);
                        }
                    } catch (error) {
                        console.error(`Error processing file ${att.storage_path}:`, error);
                        // Continue with other files
                    }
                }

                // Finalize the archive
                await archive.finalize();
            } catch (error) {
                console.error("Error processing attachments:", error);
                archive.destroy();
            }
        })();

        return new NextResponse(stream, { headers });
    } catch (error: any) {
        console.error("Error in download endpoint:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
