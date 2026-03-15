import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service';
import { getContributorColumnName } from '@/lib/job-process-assignments';
import { sendAssignmentEmail, getJobProcessLabels } from '@/lib/email';
import { createNotification } from '@/lib/notifications';
import { canUserAssignWork } from '@/lib/user-type';

// Schema for creating assignment
const assignmentSchema = z.object({
    job_process_id: z.string().uuid(),
    contributor_id: z.string().uuid(),
    description: z.string().nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
});

// POST /api/job-process-assignments - Create a new assignment (admin or employee with can_assign_jobs)
export async function POST(request: NextRequest) {
    try {
        const authClient = await createClient();
        const { data: { user }, error: authError } = await authClient.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const canAssign = await canUserAssignWork(user.id, authClient);
        if (!canAssign) {
            return NextResponse.json(
                { success: false, error: 'Forbidden. Only admins or users with assign permission can create assignments.' },
                { status: 403 }
            );
        }

        const supabase = createServiceRoleClient();
        const body = await request.json();

        const validated = assignmentSchema.parse(body);
        
        // Detect contributor column name
        const contributorCol = await getContributorColumnName(supabase);
        console.log('Using contributor column:', contributorCol);

        // Check if assignment already exists
        const { data: existing } = await supabase
            .from('job_process_assignments')
            .select('id')
            .eq('job_process_id', validated.job_process_id)
            .eq(contributorCol, validated.contributor_id)
            .maybeSingle();

        if (existing) {
            return NextResponse.json(
                { success: false, error: 'Contributor is already assigned to this process' },
                { status: 400 }
            );
        }

        // Build insert data - start with required fields only
        const insertData: Record<string, any> = {
            job_process_id: validated.job_process_id,
            [contributorCol]: validated.contributor_id,
            assigned_by: user.id,
        };
        
        // Add optional fields if they have values
        if (validated.description) insertData.description = validated.description;
        if (validated.priority) insertData.priority = validated.priority;
        if (validated.start_date) insertData.start_date = validated.start_date;
        if (validated.end_date) insertData.end_date = validated.end_date;
        
        console.log('Attempting insert with data:', insertData);

        // Try inserting - first attempt with all fields
        let { data, error } = await supabase
            .from('job_process_assignments')
            .insert(insertData)
            .select()
            .single();

        // If error mentions specific column, try without it
        if (error) {
            console.log('First insert attempt failed:', error.message);
            
            // If priority column doesn't exist, remove it and retry
            if (error.message.includes('priority')) {
                delete insertData.priority;
                console.log('Retrying without priority');
                const result = await supabase
                    .from('job_process_assignments')
                    .insert(insertData)
                    .select()
                    .single();
                data = result.data;
                error = result.error;
            }
            
            // If description column doesn't exist, remove it and retry
            if (error && error.message.includes('description')) {
                delete insertData.description;
                console.log('Retrying without description');
                const result = await supabase
                    .from('job_process_assignments')
                    .insert(insertData)
                    .select()
                    .single();
                data = result.data;
                error = result.error;
            }
            
            // If still error and mentions status/progress, they might be missing too
            if (error && (error.message.includes('status') || error.message.includes('progress'))) {
                delete insertData.status;
                delete insertData.progress;
                console.log('Retrying without status/progress');
                const result = await supabase
                    .from('job_process_assignments')
                    .insert(insertData)
                    .select()
                    .single();
                data = result.data;
                error = result.error;
            }

            // If assigned_by column doesn't exist yet (migration not run)
            if (error && error.message.includes('assigned_by')) {
                delete insertData.assigned_by;
                console.log('Retrying without assigned_by');
                const result = await supabase
                    .from('job_process_assignments')
                    .insert(insertData)
                    .select()
                    .single();
                data = result.data;
                error = result.error;
            }
        }

        if (error) {
            console.error('Final insert error:', error);
            throw error;
        }

        console.log('Assignment created:', data);

        // Get contributor info
        const { data: contributor } = await supabase
            .from('employees')
            .select('id, full_name, email')
            .eq('id', validated.contributor_id)
            .single();

        // In-app notification
        if (contributor?.id) {
            const { jobLabel, processName } = await getJobProcessLabels(supabase, validated.job_process_id);
            const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';
            await createNotification({
                userId: contributor.id,
                type: 'task_assigned',
                title: "You've been assigned a task",
                message: `You were assigned to ${processName} for ${jobLabel}.`,
                link: appUrl ? `${appUrl}/contributor_dashboard/assigned-processes` : undefined,
            });
            // Email (no-op if RESEND_API_KEY/EMAIL_FROM not set)
            if (contributor.email) {
                await sendAssignmentEmail({
                    to: contributor.email,
                    recipientName: contributor.full_name || 'there',
                    jobLabel,
                    processName,
                    appUrl: appUrl || 'http://localhost:3000',
                    fromName: process.env.EMAIL_FROM_NAME || process.env.NEXT_PUBLIC_APP_NAME,
                });
            }
        }

        // Normalize response - always return contributor_id
        const contributorId = data[contributorCol] || data.contributor_id || data.employee_id;
        
        return NextResponse.json({ 
            success: true, 
            data: { 
                ...data, 
                contributor_id: contributorId,
                contributor 
            } 
        });

    } catch (error: any) {
        console.error('Error creating assignment:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to create assignment' },
            { status: 500 }
        );
    }
}

// GET /api/job-process-assignments - Get assignments (contributors see only their own unless admin/can_assign)
export async function GET(request: NextRequest) {
    try {
        const authClient = await createClient();
        const { data: { user }, error: authError } = await authClient.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const supabase = createServiceRoleClient();
        const { searchParams } = new URL(request.url);
        const job_process_id = searchParams.get('job_process_id');
        const contributor_idParam = searchParams.get('contributor_id');
        const limit = searchParams.get('limit');

        const canAssign = await canUserAssignWork(user.id, authClient);

        // Detect contributor column name
        const contributorCol = await getContributorColumnName(supabase);

        let query = supabase
            .from('job_process_assignments')
            .select('*')
            .order('created_at', { ascending: false });

        // Contributors without assign permission see only their own assignments
        if (!canAssign) {
            query = query.eq(contributorCol, user.id);
        } else if (contributor_idParam) {
            query = query.eq(contributorCol, contributor_idParam);
        }

        if (job_process_id) {
            query = query.eq('job_process_id', job_process_id);
        }

        if (limit) {
            const n = parseInt(limit, 10);
            if (!isNaN(n) && n > 0) query = query.limit(n);
        }

        const { data: assignments, error } = await query;

        if (error) {
            console.error('Error fetching assignments:', error);
            throw error;
        }

        // Enrich with related data
        const enrichedAssignments = await Promise.all(
            (assignments || []).map(async (assignment) => {
                // Get the contributor ID from whichever column exists
                const contribId = assignment[contributorCol] || assignment.contributor_id || assignment.employee_id;
                
                // Get contributor
                const { data: contributor } = await supabase
                    .from('employees')
                    .select('id, full_name, email')
                    .eq('id', contribId)
                    .single();

                // Get job_process
                const { data: jobProcess } = await supabase
                    .from('job_processes')
                    .select('*')
                    .eq('id', assignment.job_process_id)
                    .single();

                let job = null;
                let process = null;

                if (jobProcess) {
                    // Get job
                    const { data: jobData } = await supabase
                        .from('jobs')
                        .select('id, job_name, job_number, client_id')
                        .eq('id', jobProcess.job_id)
                        .single();
                    
                    if (jobData) {
                        const { data: client } = await supabase
                            .from('clients')
                            .select('company_name')
                            .eq('id', jobData.client_id)
                            .single();
                        
                        job = { ...jobData, client };
                    }

                    // Get process
                    const processId = jobProcess.process_lookup_id || jobProcess.process_id;
                    if (processId) {
                        const { data: processData } = await supabase
                            .from('processes')
                            .select('id, name, sequence_number')
                            .eq('id', processId)
                            .single();
                        process = processData;
                    }
                }

                return {
                    ...assignment,
                    contributor_id: contribId, // Normalize to contributor_id
                    status: assignment.status || 'pending',
                    progress: assignment.progress ?? 0,
                    priority: assignment.priority || 'medium',
                    contributor,
                    job_process: jobProcess ? {
                        ...jobProcess,
                        job,
                        process
                    } : null
                };
            })
        );

        return NextResponse.json({ success: true, data: enrichedAssignments });

    } catch (error: any) {
        console.error('Error fetching assignments:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch assignments' },
            { status: 500 }
        );
    }
}

// PUT /api/job-process-assignments - Update an assignment (admin or contributor with can_assign_jobs)
export async function PUT(request: NextRequest) {
    try {
        const authClient = await createClient();
        const { data: { user }, error: authError } = await authClient.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const canAssign = await canUserAssignWork(user.id, authClient);
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or contributors with assign permission can update assignments.' }, { status: 403 });
        }

        const supabase = createServiceRoleClient();
        const body = await request.json();
        const { 
            id, 
            status, 
            progress, 
            description, 
            priority, 
            start_date, 
            end_date,
            // Completion fields
            completion_notes,
            completion_attachments,
            completed_at,
            total_time_minutes
        } = body;

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'Assignment ID is required' },
                { status: 400 }
            );
        }

        // Detect contributor column name
        const contributorCol = await getContributorColumnName(supabase);

        const updateData: Record<string, any> = {};
        if (status !== undefined) updateData.status = status;
        if (progress !== undefined) updateData.progress = progress;
        if (description !== undefined) updateData.description = description || null;
        if (priority !== undefined) updateData.priority = priority;
        if (start_date !== undefined) updateData.start_date = start_date || null;
        if (end_date !== undefined) updateData.end_date = end_date || null;
        // Completion fields
        if (completion_notes !== undefined) updateData.completion_notes = completion_notes || null;
        if (completion_attachments !== undefined) updateData.completion_attachments = completion_attachments || null;
        if (completed_at !== undefined) updateData.completed_at = completed_at || null;
        if (total_time_minutes !== undefined) updateData.total_time_minutes = total_time_minutes || 0;

        console.log('Updating assignment', id, 'with:', updateData);

        // Optional columns that might not exist in the database
        const optionalColumns = ['priority', 'description', 'completion_notes', 'completion_attachments', 'completed_at', 'total_time_minutes'];

        let { data, error } = await supabase
            .from('job_process_assignments')
            .update(updateData)
            .eq('id', id)
            .select()
            .single();

        // Keep retrying while there are column-not-found errors
        let maxRetries = optionalColumns.length;
        while (error && error.message.includes('column') && error.message.includes('schema cache') && maxRetries > 0) {
            console.log('Update failed:', error.message);
            
            // Find which optional column is mentioned in the error
            let columnRemoved = false;
            for (const col of optionalColumns) {
                if (error.message.includes(`'${col}'`) && col in updateData) {
                    delete updateData[col];
                    console.log(`Removed ${col} from update data`);
                    columnRemoved = true;
                    break;
                }
            }
            
            if (!columnRemoved) break;
            
            // Retry with remaining columns
            const result = await supabase
                .from('job_process_assignments')
                .update(updateData)
                .eq('id', id)
                .select()
                .single();
            data = result.data;
            error = result.error;
            maxRetries--;
        }

        if (error) throw error;

        // Get contributor info
        const contribId = data[contributorCol] || data.contributor_id || data.employee_id;
        const { data: contributor } = await supabase
            .from('employees')
            .select('id, full_name, email')
            .eq('id', contribId)
            .single();

        return NextResponse.json({ 
            success: true, 
            data: { 
                ...data, 
                contributor_id: contribId,
                status: data.status || 'pending',
                progress: data.progress ?? 0,
                priority: data.priority || 'medium',
                contributor 
            } 
        });

    } catch (error: any) {
        console.error('Error updating assignment:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to update assignment' },
            { status: 500 }
        );
    }
}

// DELETE /api/job-process-assignments - Remove an assignment (admin or contributor with can_assign_jobs)
export async function DELETE(request: NextRequest) {
    try {
        const authClient = await createClient();
        const { data: { user }, error: authError } = await authClient.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const canAssign = await canUserAssignWork(user.id, authClient);
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or contributors with assign permission can delete assignments.' }, { status: 403 });
        }

        const supabase = createServiceRoleClient();
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'Assignment ID is required' },
                { status: 400 }
            );
        }

        const { error } = await supabase
            .from('job_process_assignments')
            .delete()
            .eq('id', id);

        if (error) throw error;

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error('Error deleting assignment:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to delete assignment' },
            { status: 500 }
        );
    }
}
