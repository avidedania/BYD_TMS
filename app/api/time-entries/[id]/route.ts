import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateTimeEntrySchema = z.object({
    end_time: z.string().optional().nullable(),
    notes: z.string().optional(),
    is_billable: z.boolean().optional(),
    attachment: z.object({
        file_name: z.string(),
        file_size: z.number(),
        file_type: z.string(),
        storage_path: z.string(),
    }).optional().nullable(),
})

// PUT /api/time-entries/[id]
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params
        const validatedData = updateTimeEntrySchema.parse(body)
        const { attachment, ...updateData } = validatedData

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        )

        // Update time entry
        const { data: timeEntry, error } = await supabase
            .from('time_entries')
            .update(updateData)
            .eq('id', id)
            .select(`
                *,
                task_assignment:task_assignments(task_id)
            `)
            .single()

        if (error) throw error

        // Handle attachment if present
        if (attachment && timeEntry) {
            const taskId = timeEntry.task_assignment?.task_id;

            // Get user ID from the time entry (employee_id) or auth user? 
            // Better to use the employee_id from the time entry as "uploaded_by" effectively, 
            // but strict RLS might require auth.uid(). 
            // Since we are using SERVICE_ROLE_KEY here, we bypass RLS, so we can set uploaded_by manually.
            const uploadedBy = timeEntry.employee_id;

            const { error: attachmentError } = await supabase
                .from('attachments')
                .insert({
                    task_id: taskId,
                    time_entry_id: id,
                    uploaded_by: uploadedBy,
                    file_name: attachment.file_name,
                    file_size: attachment.file_size,
                    file_type: attachment.file_type,
                    storage_path: attachment.storage_path,
                })

            if (attachmentError) {
                console.error('Error creating attachment:', attachmentError);
                // Don't fail the whole request, but log it
            }
        }

        return NextResponse.json({
            success: true,
            data: timeEntry,
        })
    } catch (error: any) {
        console.error('Error updating time entry:', error)

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.issues[0].message },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// DELETE /api/time-entries/[id]
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        )

        const { error } = await supabase
            .from('time_entries')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Time entry deleted successfully',
        })
    } catch (error: any) {
        console.error('Error deleting time entry:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
