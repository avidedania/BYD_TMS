"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
    children: React.ReactNode;
    requiredRole?: 'admin' | 'employee' | 'client';
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading) {
            if (!user) {
                router.push('/login');
            } else if (requiredRole && user.role !== requiredRole) {
                // Redirect to their correct dashboard if they try to access wrong one
                const dashboardRoutes = {
                    admin: '/admin_dashboard',
                    employee: '/employee_dashboard',
                    client: '/client_dashboard',
                };
                router.push(dashboardRoutes[user.role]);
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

    if (!user || (requiredRole && user.role !== requiredRole)) {
        return null;
    }

    return <>{children}</>;
}
