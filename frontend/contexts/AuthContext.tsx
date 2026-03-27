"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface User {
    id: string;
    email: string;
    full_name: string;
    role: 'admin' | 'contributor' | 'client' | 'employee'; // 'employee' for legacy sessions (treated as contributor)
    company_name?: string; // For clients
    department?: string; // For contributors
    can_assign_jobs?: boolean; // For contributors: allowed to assign work to others
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, role: 'admin' | 'contributor' | 'client', password: string) => Promise<void>;
    logout: () => void;
    updateUser: (updates: Partial<User>) => void;
    isAuthenticated: boolean;
    /** True if user can assign contributors to processes (admin or employee with can_assign_jobs). */
    canAssignWork: boolean;
    isImpersonating: boolean;
    impersonateAsContributor: (contributor: {
        id: string;
        email: string;
        full_name: string;
        department?: string;
        can_assign_jobs?: boolean;
    }) => void;
    restoreAdminFromImpersonation: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const IMPERSONATION_ADMIN_KEY = 'impersonation_admin_user';
const ALLOWED_ADMIN_EMAIL = 'admin@jbtm.com';

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    // Check for existing session on mount
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (error) {
                console.error('Error parsing stored user:', error);
                localStorage.removeItem('user');
            }
        }
        setLoading(false);
    }, []);

    const login = async (email: string, role: 'admin' | 'contributor' | 'client', password: string) => {
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, role, password }),
                credentials: 'include',
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || 'Login failed');
            }

            const userData: User = {
                id: data.user.id,
                email: data.user.email,
                full_name: data.user.full_name,
                role: role,
                company_name: data.user.company_name,
                department: data.user.department,
                can_assign_jobs: data.user.can_assign_jobs ?? false,
            };

            setUser(userData);
            localStorage.setItem('user', JSON.stringify(userData));

            // Store employee_id separately for time tracking
            if (role === 'contributor') {
                localStorage.setItem('employee_id', data.user.id);
            }

            // Redirect to appropriate dashboard
            const dashboardRoutes = {
                admin: '/admin_dashboard',
                contributor: '/contributor_dashboard',
                client: '/client_dashboard',
            };
            router.push(dashboardRoutes[role]);
        } catch (error: any) {
            console.error('Login error:', error);
            throw error;
        }
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('employee_id');
        localStorage.removeItem(IMPERSONATION_ADMIN_KEY);
        router.push('/login');
    };

    const updateUser = (updates: Partial<User>) => {
        if (user) {
            const updatedUser = { ...user, ...updates };
            setUser(updatedUser);
            localStorage.setItem('user', JSON.stringify(updatedUser));
        }
    };

    const canAssignWork = user?.role === 'admin' || user?.can_assign_jobs === true;
    const isImpersonating = typeof window !== 'undefined' && !!localStorage.getItem(IMPERSONATION_ADMIN_KEY);

    const impersonateAsContributor = (contributor: {
        id: string;
        email: string;
        full_name: string;
        department?: string;
        can_assign_jobs?: boolean;
    }) => {
        if (!user || user.role !== 'admin' || user.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
            throw new Error('Only admin@jbtm.com can use switch mode.');
        }
        localStorage.setItem(IMPERSONATION_ADMIN_KEY, JSON.stringify(user));
        const contributorUser: User = {
            id: contributor.id,
            email: contributor.email,
            full_name: contributor.full_name,
            role: 'contributor',
            department: contributor.department,
            can_assign_jobs: contributor.can_assign_jobs ?? false,
        };
        setUser(contributorUser);
        localStorage.setItem('user', JSON.stringify(contributorUser));
        localStorage.setItem('employee_id', contributor.id);
        router.push('/contributor_dashboard');
    };

    const restoreAdminFromImpersonation = () => {
        const raw = localStorage.getItem(IMPERSONATION_ADMIN_KEY);
        if (!raw) return;
        try {
            const adminUser: User = JSON.parse(raw);
            setUser(adminUser);
            localStorage.setItem('user', JSON.stringify(adminUser));
            localStorage.removeItem('employee_id');
            localStorage.removeItem(IMPERSONATION_ADMIN_KEY);
            router.push('/admin_dashboard');
        } catch {
            localStorage.removeItem(IMPERSONATION_ADMIN_KEY);
        }
    };

    const value: AuthContextType = {
        user,
        loading,
        login,
        logout,
        updateUser,
        isAuthenticated: !!user,
        canAssignWork: !!canAssignWork,
        isImpersonating: !!isImpersonating,
        impersonateAsContributor,
        restoreAdminFromImpersonation,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
