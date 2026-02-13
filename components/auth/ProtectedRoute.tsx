"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
    children: React.ReactNode;
    requiredRole?: 'admin' | 'contributor' | 'client';
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading) {
            if (!user) {
                router.push('/login');
            } else {
                // Check if user has required role (treating 'employee' as valid for 'contributor')
                const hasPermission = requiredRole ? (
                    user.role === requiredRole ||
                    (requiredRole === 'contributor' && user.role === 'employee')
                ) : true;

                if (!hasPermission && requiredRole) {
                    // Redirect to their correct dashboard if they try to access wrong one
                    const dashboardRoutes: Record<string, string> = {
                        admin: '/admin_dashboard',
                        contributor: '/contributor_dashboard',
                        employee: '/contributor_dashboard', // Fallback for legacy sessions
                        client: '/client_dashboard',
                    };
                    const route = dashboardRoutes[user.role] || '/login';
                    if (route !== window.location.pathname) {
                        router.push(route);
                    }
                }
            }
        }
    }, [user, loading, requiredRole, router]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const hasPermission = !requiredRole || (
        user && (
            user.role === requiredRole ||
            (requiredRole === 'contributor' && user.role === 'employee')
        )
    );

    if (!user || !hasPermission) {
        return null;
    }

    return <>{children}</>;
}
