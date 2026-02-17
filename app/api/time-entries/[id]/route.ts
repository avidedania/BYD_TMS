import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

function getSupabaseClient() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

// GET /api/time-entries/[id]
export async function GET(
    request: NextRequest, 
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = getSupabaseClient();

        const { data, error } = await supabase
            .from('time_entries')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error('Error fetching time entry:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PUT /api/time-entries/[id] - Update a time entry (e.g., stop timer)
export async function PUT(
    request: NextRequest, 
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const supabase = getSupabaseClient();

        console.log('Updating time entry:', id, 'with:', body);

        // Get the existing entry to calculate duration
        const { data: existingEntry } = await supabase
            .from('time_entries')
            .select('*')
            .eq('id', id)
            .single();

        // Build update data with only core fields first
        const coreUpdateData: Record<string, any> = {};
        
        // Handle pause
        if (body.action === 'pause') {
            if (!existingEntry) {
                throw new Error('Time entry not found');
            }
            
            const now = new Date();
            const startTime = new Date(existingEntry.start_time);
            const accumulatedMinutes = existingEntry.accumulated_duration_minutes || 0;
            
            // Calculate duration from start_time (or last resume) to now
            const currentSessionMinutes = Math.round((now.getTime() - startTime.getTime()) / (1000 * 60));
            
            // Add current session to accumulated duration
            coreUpdateData.accumulated_duration_minutes = accumulatedMinutes + currentSessionMinutes;
            coreUpdateData.paused_at = now.toISOString();
        }
        
        // Handle resume
        if (body.action === 'resume') {
            if (!existingEntry) {
                throw new Error('Time entry not found');
            }
            
            const now = new Date();
            // Reset start_time to now (so duration calculation continues from this point)
            coreUpdateData.start_time = now.toISOString();
            coreUpdateData.paused_at = null;
        }
        
        if (body.end_time) {
            coreUpdateData.end_time = body.end_time;
            
            if (existingEntry?.start_time) {
                const startTime = new Date(existingEntry.start_time);
                const endTime = new Date(body.end_time);
                const accumulatedMinutes = existingEntry.accumulated_duration_minutes || 0;
                
                // If paused, use accumulated duration
                // If running, calculate: accumulated + (end_time - start_time)
                if (existingEntry.paused_at) {
                    coreUpdateData.duration_minutes = accumulatedMinutes;
                } else {
                    const currentSessionMinutes = Math.round((endTime.getTime() - startTime.getTime()) / (1000 * 60));
                    coreUpdateData.duration_minutes = accumulatedMinutes + currentSessionMinutes;
                }
            }
        }

        console.log('Core update data:', coreUpdateData);

        // First, update with core fields only (end_time, duration)
        let { data, error } = await supabase
            .from('time_entries')
            .update(coreUpdateData)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('Error updating core fields:', error);
            throw error;
        }

        // Now try to update notes separately if provided
        if (body.notes !== undefined && body.notes !== null) {
            console.log('Attempting to update notes:', body.notes);
            const { error: notesError } = await supabase
                .from('time_entries')
                .update({ notes: body.notes })
                .eq('id', id);
            
            if (notesError) {
                console.log('Could not save notes (column may not exist):', notesError.message);
                // Don't throw - notes are optional
            }
        }

        // Try to update attachments separately if provided
        if (body.attachments !== undefined && body.attachments !== null && body.attachments.length > 0) {
            console.log('Attempting to update attachments:', body.attachments);
            const { error: attachError } = await supabase
                .from('time_entries')
                .update({ attachments: body.attachments })
                .eq('id', id);
            
            if (attachError) {
                console.log('Could not save attachments (column may not exist):', attachError.message);
                // Don't throw - attachments are optional
            }
        }

        // Fetch the final data
        const { data: finalData } = await supabase
            .from('time_entries')
            .select('*')
            .eq('id', id)
            .single();
        
        data = finalData;

        if (error) {
            console.error('Error updating time entry:', error);
            throw error;
        }

        console.log('Time entry updated:', data);
        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error('Error in PUT /api/time-entries/[id]:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// DELETE /api/time-entries/[id]
export async function DELETE(
    request: NextRequest, 
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = getSupabaseClient();

        const { error } = await supabase
            .from('time_entries')
            .delete()
            .eq('id', id);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error deleting time entry:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
