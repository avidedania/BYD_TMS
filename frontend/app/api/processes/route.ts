import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { canUserAssignWork } from '@/lib/user-type'

const createProcessSchema = z.object({
    name: z.string().min(1, 'Process name is required'),
    description: z.string().optional(),
    sequence_number: z.number().int().positive('Sequence number must be positive'),
    hourly_rate: z.number().nonnegative('Hourly rate must be non-negative').default(0),
    is_active: z.boolean().default(true),
})

const updateProcessSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    sequence_number: z.number().int().positive().optional(),
    hourly_rate: z.number().nonnegative().optional(),
    is_active: z.boolean().optional(),
})

async function ensureProcessAccess() {
    const authClient = await createClient()
    const { data: { user }, error: authError } = await authClient.auth.getUser()
    if (authError || !user) {
        return { error: NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 }) }
    }

    const canAssign = await canUserAssignWork(user.id, authClient)
    if (!canAssign) {
        return {
            error: NextResponse.json(
                { success: false, error: 'Forbidden. Only admins or contributors with assign permission can manage processes.' },
                { status: 403 }
            )
        }
    }

    return { error: null }
}

// GET /api/processes - only active processes by default (journey mapping list)
export async function GET(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const { searchParams } = new URL(request.url)
        const includeInactive = searchParams.get('include_inactive') === 'true'

        const supabase = createServiceRoleClient()

        let query = supabase
            .from('processes')
            .select('*')
            .order('sequence_number', { ascending: true })
        if (!includeInactive) {
            query = query.eq('is_active', true)
        }
        const { data: processes, error } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: processes,
            total: processes?.length || 0
        })
    } catch (error: any) {
        console.error('Error fetching processes:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/processes - Create a new process
export async function POST(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const body = await request.json()
        const validatedData = createProcessSchema.parse(body)

        const supabase = createServiceRoleClient()

        const { data: processRecord, error } = await supabase
            .from('processes')
            .insert(validatedData)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: processRecord,
        }, { status: 201 })
    } catch (error: any) {
        console.error('Error creating process:', error)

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

// PUT /api/processes - Update a process
export async function PUT(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const body = await request.json()
        const { id, ...updateData } = body

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'Process ID is required' },
                { status: 400 }
            )
        }

        const validatedData = updateProcessSchema.parse(updateData)

        const supabase = createServiceRoleClient()

        const { data: processRecord, error } = await supabase
            .from('processes')
            .update(validatedData)
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: processRecord,
        })
    } catch (error: any) {
        console.error('Error updating process:', error)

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

// DELETE /api/processes - Delete a process
export async function DELETE(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'Process ID is required' },
                { status: 400 }
            )
        }

        const supabase = createServiceRoleClient()

        const { error } = await supabase
            .from('processes')
            .delete()
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Process deleted successfully'
        })
    } catch (error: any) {
        console.error('Error deleting process:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
