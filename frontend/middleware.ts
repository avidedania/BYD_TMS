import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { resolveUserType } from '@/lib/user-type'

/** Map resolved user type to dashboard; middleware uses 'employee' -> contributor_dashboard */
function getDashboardForUserType(userType: 'admin' | 'employee' | 'client' | null): string | null {
    if (userType === 'admin') return '/admin_dashboard'
    if (userType === 'employee') return '/contributor_dashboard'
    if (userType === 'client') return '/client_dashboard'
    return null
}

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    try {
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
            const userType = await resolveUserType(session.user.id, supabase)
            const dashboard = getDashboardForUserType(userType)
            if (dashboard) return NextResponse.redirect(new URL(dashboard, request.url))
        }
    } catch (_) {
        // If Supabase or resolveUserType fails, still allow the request through
    }

    return response
}

export const config = {
    matcher: [
        '/login',
        '/admin_dashboard/:path*',
        '/contributor_dashboard/:path*',
        '/client_dashboard/:path*',
    ],
}
