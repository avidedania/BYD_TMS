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

// POST /api/processes - Create a new process with automatic shifting
export async function POST(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const body = await request.json()
        const validatedData = createProcessSchema.parse(body)
        const targetSeq = validatedData.sequence_number

        const supabase = createServiceRoleClient()

        // 1. Shift others up to make room
        // We'll perform an explicit update to be safe since RPC might not exist
        const { data: toShift } = await supabase
            .from('processes')
            .select('id, sequence_number')
            .gte('sequence_number', targetSeq)

        if (toShift && toShift.length > 0) {
            await Promise.all(toShift.map(o => 
                supabase.from('processes').update({ sequence_number: o.sequence_number + 1 }).eq('id', o.id)
            ))
        }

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
        return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
}

// PUT /api/processes - Update a process with shifting
export async function PUT(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const body = await request.json()
        const { id, ...updateData } = body

        if (!id) return NextResponse.json({ success: false, error: 'Process ID is required' }, { status: 400 })

        const validatedData = updateProcessSchema.parse(updateData)
        const supabase = createServiceRoleClient()

        // Get current state to check if sequence changed
        const { data: current } = await supabase.from('processes').select('sequence_number').eq('id', id).single()
        
        if (current && validatedData.sequence_number && validatedData.sequence_number !== current.sequence_number) {
            const oldSeq = current.sequence_number
            const newSeq = validatedData.sequence_number

            if (newSeq < oldSeq) {
                // Moving UP (e.g. 5 -> 2)
                // Shift 2,3,4 to 3,4,5
                const { data: toShift } = await supabase.from('processes').select('id, sequence_number').gte('sequence_number', newSeq).lt('sequence_number', oldSeq)
                if (toShift) {
                    await Promise.all(toShift.map(s => supabase.from('processes').update({ sequence_number: s.sequence_number + 1 }).eq('id', s.id)))
                }
            } else {
                // Moving DOWN (e.g. 2 -> 5)
                // Shift 3,4,5 to 2,3,4
                const { data: toShift } = await supabase.from('processes').select('id, sequence_number').gt('sequence_number', oldSeq).lte('sequence_number', newSeq)
                if (toShift) {
                    await Promise.all(toShift.map(s => supabase.from('processes').update({ sequence_number: s.sequence_number - 1 }).eq('id', s.id)))
                }
            }
        }

        const { data: processRecord, error } = await supabase
            .from('processes')
            .update(validatedData)
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({ success: true, data: processRecord })
    } catch (error: any) {
        console.error('Error updating process:', error)
        return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
}

// DELETE /api/processes - Delete a process and close gap
export async function DELETE(request: Request) {
    try {
        const access = await ensureProcessAccess()
        if (access.error) return access.error

        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')
        if (!id) return NextResponse.json({ success: false, error: 'Process ID is required' }, { status: 400 })

        const supabase = createServiceRoleClient()

        // Get sequence before deleting
        const { data: current } = await supabase.from('processes').select('sequence_number').eq('id', id).single()

        const { error: deleteError } = await supabase.from('processes').delete().eq('id', id)
        if (deleteError) throw deleteError

        if (current) {
            // Close gap: Shift everything > deletedSeq down
            const { data: toShift } = await supabase.from('processes').select('id, sequence_number').gt('sequence_number', current.sequence_number)
            if (toShift) {
                await Promise.all(toShift.map(s => supabase.from('processes').update({ sequence_number: s.sequence_number - 1 }).eq('id', s.id)))
            }
        }

        return NextResponse.json({ success: true, message: 'Process deleted successfully' })
    } catch (error: any) {
        console.error('Error deleting process:', error)
        return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
}
