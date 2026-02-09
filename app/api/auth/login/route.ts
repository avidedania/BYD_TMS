import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    role: z.enum(['admin', 'employee', 'client']),
});

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { email: rawEmail, role } = loginSchema.parse(body);
        const email = rawEmail.toLowerCase();

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false
                }
            }
        );

        // Query the appropriate table based on role
        let user = null;
        let error = null;

        if (role === 'admin') {
            // For admin, we'll check employees table with a specific admin flag or email
            // For now, we'll just check if email exists in employees table
            const { data, error: queryError } = await supabase
                .from('employees')
                .select('id, email, full_name, department')
                .eq('email', email)
                .single();

            user = data;
            error = queryError;
        } else if (role === 'employee') {
            const { data, error: queryError } = await supabase
                .from('employees')
                .select('id, email, full_name, department, hourly_rate')
                .eq('email', email)
                .single();

            user = data;
            error = queryError;
        } else if (role === 'client') {
            const { data, error: queryError } = await supabase
                .from('clients')
                .select('id, email, full_name, company_name')
                .eq('email', email)
                .single();

            user = data;
            error = queryError;
        }

        if (error || !user) {
            return NextResponse.json(
                {
                    success: false,
                    error: `No ${role} found with this email address`
                },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            user: user,
            role: role,
        });

    } catch (error: any) {
        console.error('Login error:', error);

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { success: false, error: error.issues[0].message },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { success: false, error: 'Login failed. Please try again.' },
            { status: 500 }
        );
    }
}
