import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { requireAdminUser, requireAdminOrAssignWork } from '@/lib/auth/require-admin'

// Validation schema
const createEmployeeSchema = z.object({
    email: z.string().email('Invalid email address'),
    full_name: z.string().min(2, 'Name must be at least 2 characters'),
    phone: z.string().optional(),
    department: z.string().min(1, 'Department is required'),
    hourly_rate: z.union([z.string(), z.number()]).transform((val) => {
        const num = typeof val === 'string' ? parseFloat(val) : val;
        return isNaN(num) ? null : num;
    }).pipe(z.number().min(0, 'Hourly rate must be positive').nullable()),
    is_active: z.boolean().default(true),
    can_assign_jobs: z.boolean().default(false),
})

// Password generation utility
function generatePassword(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%'
    let password = ''
    for (let i = 0; i < 12; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return password
}

// GET /api/employees - List employees (admin; or assign-capable contributors for job assignment UI)
export async function GET(request: Request) {
    try {
        const authCheck = await requireAdminOrAssignWork()
        if (!authCheck.ok) {
            return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status })
        }

        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search') || ''
        const department = searchParams.get('department') || ''
        const status = searchParams.get('status') || ''
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '100', 10)))
        const offset = (page - 1) * limit

        const supabase = createServiceRoleClient()

        let query = supabase
            .from('employees')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        // Apply filters
        if (search) {
            query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`)
        }

        if (department) {
            query = query.eq('department', department)
        }

        if (status === 'active') {
            query = query.eq('is_active', true)
        } else if (status === 'inactive') {
            query = query.eq('is_active', false)
        }

        const { data: employees, error, count } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: employees,
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit) || 1,
        })
    } catch (error: any) {
        console.error('Error fetching employees:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/employees - Create new employee
export async function POST(request: Request) {
    try {
        const adminCheck = await requireAdminUser()
        if (!adminCheck.ok) {
            return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status })
        }

        const body = await request.json()

        // Validate input
        const validatedData = createEmployeeSchema.parse(body)

        // Generate password
        const password = generatePassword()

        const supabase = createServiceRoleClient()

        // 1. Create user in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: validatedData.email,
            password: password,
            email_confirm: true,
        })

        if (authError) throw authError
        if (!authData.user) throw new Error('Failed to create auth user')

        // 2. Insert into employees table
        const { data: employee, error: dbError } = await supabase
            .from('employees')
            .insert({
                id: authData.user.id,
                email: validatedData.email,
                full_name: validatedData.full_name,
                phone: validatedData.phone || null,
                department: validatedData.department,
                hourly_rate: validatedData.hourly_rate || null,
                is_active: validatedData.is_active,
                can_assign_jobs: validatedData.can_assign_jobs ?? false,
            })
            .select()
            .single()

        if (dbError) {
            // Rollback: delete auth user if database insert fails
            await supabase.auth.admin.deleteUser(authData.user.id)
            throw dbError
        }

        return NextResponse.json({
            success: true,
            data: employee,
            password: password, // Return password to show to admin
        })
    } catch (error: any) {
        console.error('Error creating employee:', error)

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
