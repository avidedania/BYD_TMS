import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@supabase/ssr';
import { createServiceRoleClient } from '@/lib/supabase/service';
import { isLoginRateLimited } from '@/lib/rate-limit';

const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    role: z.enum(['admin', 'contributor', 'client']),
    password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email: rawEmail, role, password } = loginSchema.parse(body);
        const email = rawEmail.toLowerCase();

        // Temporary rule: only a single hard-coded admin can log in as admin.
        // Other users must use contributor/client roles even if an admin record exists.
        if (role === 'admin' && email !== 'admin@jbtm.com') {
            return NextResponse.json(
                { success: false, error: 'Only admin@jbtm.com can log in as admin right now.' },
                { status: 403 }
            );
        }

        // Rate limit: 5 attempts per 15 min per email:role
        const identifier = `${email}:${role}`;
        const rateLimited = await isLoginRateLimited(identifier);
        if (rateLimited) {
            return NextResponse.json(
                { success: false, error: 'Too many login attempts. Try again in 15 minutes.' },
                { status: 429 }
            );
        }

        // Build response we'll return so we can attach Set-Cookie to it
        const response = NextResponse.json({ success: false });
        const supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    getAll() {
                        return request.cookies.getAll();
                    },
                    setAll(cookiesToSet) {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            response.cookies.set(name, value, options)
                        );
                    },
                },
            }
        );

        // Sign in with Supabase Auth so session is stored in cookies (fixes 401 on /api/notifications etc.)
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

        const serviceSupabase = createServiceRoleClient();
        let user = null;
        let error = null;

        if (role === 'admin') {
            const { data, error: queryError } = await serviceSupabase
                .from('admins')
                .select('id, email, full_name')
                .ilike('email', email)
                .maybeSingle();
            user = data;
            error = queryError;
        } else if (role === 'contributor') {
            const { data, error: queryError } = await serviceSupabase
                .from('employees')
                .select('id, email, full_name, department, can_assign_jobs')
                .ilike('email', email)
                .maybeSingle();
            user = data;
            error = queryError;
        } else if (role === 'client') {
            const { data, error: queryError } = await serviceSupabase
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

        // Return JSON success with the same cookies (session) we set during signIn
        const finalResponse = NextResponse.json({ success: true, user, role });
        response.cookies.getAll().forEach((cookie) => {
            finalResponse.cookies.set(cookie.name, cookie.value, { path: '/' });
        });
        return finalResponse;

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
