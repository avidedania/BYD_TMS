import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendAssignmentEmail, getJobProcessLabels } from '@/lib/email';
import { createNotification } from '@/lib/notifications';
import { canUserAssignWork } from '@/lib/user-type';

const assignSchema = z.object({
    contributor_id: z.string().uuid('Invalid contributor ID'),
});

// GET /api/job-processes/[id]/assignments
export async function GET(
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
        const { data: assignments, error } = await supabase
            .from('job_process_assignments')
            .select(`
                *,
                contributor:employees(id, full_name, email)
            `)
            .eq('job_process_id', id);

        if (error) throw error;

        return NextResponse.json({
            success: true,
            data: assignments
        });
    } catch (error: any) {
        console.error('Error fetching assignments:', error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// POST /api/job-processes/[id]/assignments
export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const supabase = await createClient();

        // Check authentication & permission (admin or employee with can_assign_jobs)
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const canAssign = await canUserAssignWork(user.id, supabase);
        if (!canAssign) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins or users with assign permission can assign contributors.' }, { status: 403 });
        }

        const { id } = await params;
        const body = await request.json();
        const validatedData = assignSchema.parse(body);

        const { data: assignment, error } = await supabase
            .from('job_process_assignments')
            .insert({
                job_process_id: id,
                contributor_id: validatedData.contributor_id,
                status: 'pending',
                progress: 0,
                assigned_by: user.id
            })
            .select(`
                *,
                contributor:employees(id, full_name, email)
            `)
            .single();

        if (error) {
            if (error.code === '23505') { // Unique violation
                return NextResponse.json({ success: false, error: 'Contributor is already assigned to this process' }, { status: 409 });
            }
            throw error;
        }

        // In-app notification + assignment email
        const contributor = assignment?.contributor as { id: string; full_name?: string; email?: string } | null;
        if (contributor?.id) {
            const serviceSupabase = createServiceRoleClient();
            const { jobLabel, processName } = await getJobProcessLabels(serviceSupabase, id);
            const appUrl = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
            await createNotification({
                userId: contributor.id,
                type: 'task_assigned',
                title: "You've been assigned a task",
                message: `You were assigned to ${processName} for ${jobLabel}.`,
                link: appUrl ? `${appUrl}/contributor_dashboard/assigned-processes` : undefined,
            });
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

        return NextResponse.json({
            success: true,
            data: assignment
        });

    } catch (error: any) {
        console.error('Error assigning contributor:', error);
        if (error instanceof z.ZodError) {
            return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 });
        }
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// DELETE /api/job-processes/[id]/assignments?contributor_id=...
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { searchParams } = new URL(request.url);
        const contributor_id = searchParams.get('contributor_id');

        if (!contributor_id) {
            return NextResponse.json({ success: false, error: 'Contributor ID is required' }, { status: 400 });
        }

        const { id } = await params;
        const supabase = await createClient();

        // Check authentication & admin status
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        // Verify admin
        const { data: admin } = await supabase
            .from('admins')
            .select('id')
            .eq('id', user.id)
            .single();

        if (!admin) {
            return NextResponse.json({ success: false, error: 'Forbidden. Only admins can remove assignments.' }, { status: 403 });
        }

        const { error } = await supabase
            .from('job_process_assignments')
            .delete()
            .eq('job_process_id', id)
            .eq('contributor_id', contributor_id);

        if (error) throw error;

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error('Error removing assignment:', error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
