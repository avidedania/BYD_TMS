import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    role: z.enum(['admin', 'contributor', 'client']),
    password: z.string().min(1, 'Password is required'),
});

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { email: rawEmail, role, password } = loginSchema.parse(body);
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

        // Verify password with Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (authError || !authData.user) {
            return NextResponse.json(
                { success: false, error: 'Invalid email or password' },
                { status: 401 }
            );
        }

        // Look up user in the chosen role table by email
        // Service role key bypasses RLS, so this should work even with the session from signIn
        let user = null;
        let error = null;

        // Case-insensitive email lookup (DB may store different casing)
        if (role === 'admin') {
            const { data, error: queryError } = await supabase
                .from('admins')
                .select('id, email, full_name')
                .ilike('email', email)
                .maybeSingle();
            user = data;
            error = queryError;
        } else if (role === 'contributor') {
            const { data, error: queryError } = await supabase
                .from('employees')
                .select('id, email, full_name, department')
                .ilike('email', email)
                .maybeSingle();
            user = data;
            error = queryError;
        } else if (role === 'client') {
            const { data, error: queryError } = await supabase
                .from('clients')
                .select('id, email, full_name, company_name')
                .ilike('email', email)
                .maybeSingle();
            user = data;
            error = queryError;
        }

        if (error) {
            console.error('Login role lookup error:', role, error);
            return NextResponse.json(
                { success: false, error: `Could not find ${role} account. ${error.message}` },
                { status: 404 }
            );
        }
        if (!user) {
            return NextResponse.json(
                { success: false, error: `No ${role} found for this account` },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            user,
            role,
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
