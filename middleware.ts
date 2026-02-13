import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

async function detectUserTypeServer(userId: string, supabase: any) {
    // Check admins
    const { data: admin } = await supabase
        .from('admins')
        .select('id')
        .eq('id', userId)
        .single()
    if (admin) return 'admin'

    // Check employees (now contributors)
    const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('id', userId)
        .single()
    if (employee) return 'contributor'

    // Check clients
    const { data: client } = await supabase
        .from('clients')
        .select('id')
        .eq('id', userId)
        .single()
    if (client) return 'client'

    return null
}

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
                    response = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const { data: { session } } = await supabase.auth.getSession()

    // Protected routes
    const isProtectedRoute =
        request.nextUrl.pathname.startsWith('/admin_dashboard') ||
        request.nextUrl.pathname.startsWith('/contributor_dashboard') ||
        request.nextUrl.pathname.startsWith('/client_dashboard')

    // Redirect to login if accessing protected route without session
    // NOTE: Disabled because the app uses custom email-only login that doesn't create a Supabase session
    /*
    if (isProtectedRoute && !session) {
        return NextResponse.redirect(new URL('/login', request.url))
    }
    */

    // Redirect to appropriate dashboard if already logged in and trying to access login
    if (request.nextUrl.pathname === '/login' && session) {
        const userType = await detectUserTypeServer(session.user.id, supabase)
        if (userType === 'admin') return NextResponse.redirect(new URL('/admin_dashboard', request.url))
        if (userType === 'contributor') return NextResponse.redirect(new URL('/contributor_dashboard', request.url))
        if (userType === 'client') return NextResponse.redirect(new URL('/client_dashboard', request.url))
    }

    return response
}

export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
