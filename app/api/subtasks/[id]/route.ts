import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateSubtaskSchema = z.object({
    is_completed: z.boolean(),
})

// PATCH /api/subtasks/[id]
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params
        const { is_completed } = updateSubtaskSchema.parse(body)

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

        const { data: subtask, error } = await supabase
            .from('subtasks')
            .update({ is_completed, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: subtask,
        })
    } catch (error: any) {
        console.error('Error updating subtask:', error)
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
