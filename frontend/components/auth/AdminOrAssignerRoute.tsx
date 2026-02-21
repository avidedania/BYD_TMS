"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

const ASSIGNMENTS_PATH = "/admin_dashboard/assignments";

/**
 * Allows: (1) admin for all paths, (2) contributor with can_assign_jobs only for /admin_dashboard/assignments.
 */
export function AdminOrAssignerRoute({ children }: { children: React.ReactNode }) {
    const { user, loading, canAssignWork } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (loading) return;
        if (!user) {
            router.push("/login");
            return;
        }
        const isAssignments = pathname === ASSIGNMENTS_PATH;
        const isAdmin = user.role === "admin";
        const isAssignerOnAssignments = (user.role === "contributor" || user.role === "employee") && canAssignWork && isAssignments;
        if (!isAdmin && !isAssignerOnAssignments) {
            if (user.role === "contributor" || user.role === "employee") {
                router.replace("/contributor_dashboard");
            } else {
                router.replace("/login");
            }
        }
    }, [user, loading, canAssignWork, pathname, router]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (!user) return null;

    const isAssignments = pathname === ASSIGNMENTS_PATH;
    const isAdmin = user.role === "admin";
    const isAssignerOnAssignments = (user.role === "contributor" || user.role === "employee") && canAssignWork && isAssignments;

    if (!isAdmin && !isAssignerOnAssignments) return null;

    return <>{children}</>;
}
