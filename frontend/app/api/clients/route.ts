import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { requireAdminOrAssignWork } from '@/lib/auth/require-admin'

// Validation schema
const createClientSchema = z.object({
    email: z.string().email('Invalid email address'),
    full_name: z.string().min(2, 'Name must be at least 2 characters'),
    company_name: z.string().min(1, 'Company name is required'),
    phone: z.string().optional(),
    address: z.string().optional(),
    is_active: z.boolean().default(true),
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

// GET /api/clients - List clients (admin full list; assign-capable contributors for job creation)
export async function GET(request: Request) {
    try {
        const authCheck = await requireAdminOrAssignWork()
        if (!authCheck.ok) {
            return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status })
        }

        const { searchParams } = new URL(request.url)
        const search = searchParams.get('search') || ''
        const status = searchParams.get('status') || ''
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '100', 10)))
        const offset = (page - 1) * limit

        const supabase = createServiceRoleClient()

        let query = supabase
            .from('clients')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        // Apply filters
        if (search) {
            query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,company_name.ilike.%${search}%`)
        }

        if (status === 'active') {
            query = query.eq('is_active', true)
        } else if (status === 'inactive') {
            query = query.eq('is_active', false)
        }

        const { data: clients, error, count } = await query

        if (error) throw error

        return NextResponse.json({
            success: true,
            data: clients,
            total: count || 0,
            page,
            limit,
            totalPages: Math.ceil((count || 0) / limit) || 1,
        })
    } catch (error: any) {
        console.error('Error fetching clients:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}

// POST /api/clients - Create new client (admin or assign-capable contributor)
export async function POST(request: Request) {
    try {
        const authCheck = await requireAdminOrAssignWork()
        if (!authCheck.ok) {
            return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status })
        }

        const body = await request.json()
        const validatedData = createClientSchema.parse(body)
        const password = generatePassword()

        const supabase = createServiceRoleClient()

        // Create user in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: validatedData.email,
            password: password,
            email_confirm: true,
        })

        if (authError) throw authError
        if (!authData.user) throw new Error('Failed to create auth user')

        // Insert into clients table
        const { data: client, error: dbError } = await supabase
            .from('clients')
            .insert({
                id: authData.user.id,
                email: validatedData.email,
                full_name: validatedData.full_name,
                company_name: validatedData.company_name,
                phone: validatedData.phone || null,
                address: validatedData.address || null,
                is_active: validatedData.is_active,
            })
            .select()
            .single()

        if (dbError) {
            await supabase.auth.admin.deleteUser(authData.user.id)
            throw dbError
        }

        return NextResponse.json({
            success: true,
            data: client,
            password: password,
        })
    } catch (error: any) {
        console.error('Error creating client:', error)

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
