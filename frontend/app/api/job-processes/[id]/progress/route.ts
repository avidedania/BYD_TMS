
import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const progressSchema = z.object({
    progress: z.number().min(0).max(100),
    status: z.enum(['pending', 'in_progress', 'completed', 'blocked']).optional()
});

// PATCH /api/job-processes/[id]/progress
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const supabase = await createClient();

        // Check authentication
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        const body = await request.json();
        const validatedData = progressSchema.parse(body);

        // Update the assignment for the current user
        const { data: assignment, error } = await supabase
            .from('job_process_assignments')
            .update({
                progress: validatedData.progress,
                ...(validatedData.status ? { status: validatedData.status } : {}),
                updated_at: new Date().toISOString()
            })
            .eq('job_process_id', id)
            .eq('contributor_id', user.id) // Ensure updating own assignment
            .select()
            .single();

        if (error) throw error;

        // Optionally, we could update the parent Job Process status if all assignments are complete?
        // But for now, let's keep it simple. The Admin will manually mark the Process as complete usually, 
        // or we can add logic later to auto-complete.

        return NextResponse.json({
            success: true,
            data: assignment
        });

    } catch (error: any) {
        console.error('Error updating progress:', error);
        if (error instanceof z.ZodError) {
            return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 });
        }
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
