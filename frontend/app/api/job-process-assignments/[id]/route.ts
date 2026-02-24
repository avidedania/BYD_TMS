import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service';
import { getContributorColumnName } from '@/lib/job-process-assignments';
import { canUserAssignWork } from '@/lib/user-type';

// GET /api/job-process-assignments/[id] - Get a single assignment
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = createServiceRoleClient();
        const contributorCol = await getContributorColumnName(supabase);

        const { data: assignment, error } = await supabase
            .from('job_process_assignments')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        if (!assignment) {
            return NextResponse.json(
                { success: false, error: 'Assignment not found' },
                { status: 404 }
            );
        }

        // Get contributor info
        const contribId = assignment[contributorCol] || assignment.contributor_id || assignment.employee_id;
        const { data: contributor } = await supabase
            .from('employees')
            .select('id, full_name, email')
            .eq('id', contribId)
            .single();

        return NextResponse.json({
            success: true,
            data: {
                ...assignment,
                contributor_id: contribId,
                status: assignment.status || 'pending',
                progress: assignment.progress ?? 0,
                priority: assignment.priority || 'medium',
                contributor
            }
        });

    } catch (error: any) {
        console.error('Error fetching assignment:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch assignment' },
            { status: 500 }
        );
    }
}

// PUT /api/job-process-assignments/[id] - Update an assignment (admin or contributor with can_assign_jobs)
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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

        const { id } = await params;
        const supabase = createServiceRoleClient();
        const body = await request.json();
        
        console.log('=== PUT /api/job-process-assignments/[id] ===');
        console.log('Assignment ID:', id);
        console.log('Body:', body);

        const { 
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

        const contributorCol = await getContributorColumnName(supabase);

        // Build update data - only include fields that are provided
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

        console.log('Update data:', updateData);

        // Optional columns that might not exist in the database
        const optionalColumns = ['priority', 'description', 'completion_notes', 'completion_attachments', 'completed_at', 'total_time_minutes'];
        
        // Try update, progressively removing optional columns if they don't exist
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
            
            if (!columnRemoved) {
                // No optional column found in error - break to avoid infinite loop
                break;
            }
            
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

        if (error) {
            console.error('Final update error:', error);
            throw error;
        }

        if (!data) {
            return NextResponse.json(
                { success: false, error: 'Assignment not found' },
                { status: 404 }
            );
        }

        // Get contributor info
        const contribId = data[contributorCol] || data.contributor_id || data.employee_id;
        const { data: contributor } = await supabase
            .from('employees')
            .select('id, full_name, email')
            .eq('id', contribId)
            .single();

        console.log('Assignment updated successfully:', data);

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

// DELETE /api/job-process-assignments/[id] - Delete an assignment (admin or contributor with can_assign_jobs)
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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

        const { id } = await params;
        const supabase = createServiceRoleClient();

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
