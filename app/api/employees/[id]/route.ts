import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'

// Validation schema for update
const updateEmployeeSchema = z.object({
    full_name: z.string().min(2, 'Name must be at least 2 characters').optional(),
    phone: z.string().optional(),
    department: z.string().min(1, 'Department is required').optional(),
    hourly_rate: z.union([z.string(), z.number()]).transform((val) => {
        const num = typeof val === 'string' ? parseFloat(val) : val;
        return isNaN(num) ? null : num;
    }).pipe(z.number().min(0, 'Hourly rate must be positive').nullable()).optional(),
    is_active: z.boolean().optional(),
})

// PUT /api/employees/[id]
export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json()
        const { id } = await params

        // Validate input
        const validatedData = updateEmployeeSchema.parse(body)

        // Use service role to bypass RLS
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

        // Update employee
        const { data: employee, error } = await supabase
            .from('employees')
            .update(validatedData)
            .eq('id', id)
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: employee,
        })
    } catch (error: any) {
        console.error('Error updating employee:', error)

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

// DELETE /api/employees/[id]
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params

        // Use service role to bypass RLS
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

        // Delete from auth (cascade will delete from employees table)
        const { error } = await supabase.auth.admin.deleteUser(id)

        if (error) throw error

        return NextResponse.json({
            success: true,
            message: 'Employee deleted successfully',
        })
    } catch (error: any) {
        console.error('Error deleting employee:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
