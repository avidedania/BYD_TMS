import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateClientSchema = z.object({
    full_name: z.string().min(2).optional(),
    company_name: z.string().min(1).optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
    is_active: z.boolean().optional(),
})

// PUT /api/clients/[id]
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params
        const validatedData = updateClientSchema.parse(body)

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

        const { data: client, error } = await supabase
            .from('clients')
            .update(validatedData)
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: client,
        })
    } catch (error: any) {
        console.error('Error updating client:', error)

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.errors[0].message },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// DELETE /api/clients/[id]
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

        const { error } = await supabase.auth.admin.deleteUser(id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Client deleted successfully',
        })
    } catch (error: any) {
        console.error('Error deleting client:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
