"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import { cn } from "@/lib/utils";
import { 
    CheckSquare, 
    Clock, 
    Home, 
    Menu, 
    X, 
    Kanban,
    Users,
    UserCog
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const baseNavigation = [
    { name: "Dashboard", href: "/contributor_dashboard", icon: Home },
    { name: "My Processes", href: "/contributor_dashboard/assigned-processes", icon: Kanban },
    { name: "Team Work", href: "/contributor_dashboard/team-work", icon: Users },
    { name: "Time Tracking", href: "/contributor_dashboard/time-tracking", icon: Clock },
];

export function ContributorSidebar() {
    const pathname = usePathname();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const { user, canAssignWork } = useAuth();
    const [hasAssignments, setHasAssignments] = useState<boolean | null>(null);

    // Contributors see "Team Work" only if they have at least one assignment
    useEffect(() => {
        if (!user || canAssignWork) {
            setHasAssignments(true);
            return;
        }
        let cancelled = false;
        fetch("/api/job-process-assignments?limit=1", { credentials: "include" })
            .then((res) => res.json())
            .then((data) => {
                if (!cancelled) setHasAssignments(data.success && (data.data?.length ?? 0) > 0);
            })
            .catch(() => {
                if (!cancelled) setHasAssignments(false);
            });
        return () => { cancelled = true; };
    }, [user, canAssignWork]);

    const navigation = useMemo(() => {
        let nav = baseNavigation;
        if (hasAssignments === false) {
            nav = nav.filter((item) => item.name !== "Team Work");
        }
        if (canAssignWork) {
            nav = [...nav, { name: "Jobs & Assignments", href: "/contributor_dashboard/jobs-and-assignments", icon: UserCog }];
        }
        return nav;
    }, [canAssignWork, hasAssignments]);

    return (
        <>
            {/* Mobile Menu Button */}
            <div className="lg:hidden fixed top-4 left-4 z-50">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setIsMobileOpen(!isMobileOpen)}
                >
                    {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </Button>
            </div>

            {/* Overlay */}
            {isMobileOpen && (
                <div
                    className="lg:hidden fixed inset-0 bg-black/50 z-40"
                    onClick={() => setIsMobileOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside
                className={cn(
                    "fixed top-0 left-0 z-40 h-screen w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 flex flex-col",
                    isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                )}
            >
                {/* Logo */}
                <div className="flex h-16 items-center border-b px-6">
                    <Link href="/contributor_dashboard" className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                            <CheckSquare className="h-5 w-5 text-primary-foreground" />
                        </div>
                        <div>
                            <span className="font-semibold">Task Manager</span>
                            <p className="text-[10px] text-muted-foreground">Contributor Panel</p>
                        </div>
                    </Link>
                </div>

                {/* Navigation */}
                <nav className="flex-1 space-y-1 px-3 py-4">
                    {navigation.map((item) => {
                        const isActive = item.href === "/contributor_dashboard"
                            ? pathname === item.href
                            : pathname === item.href || (pathname?.startsWith(item.href + "/") ?? false);
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                onClick={() => setIsMobileOpen(false)}
                                className={cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                                    isActive
                                        ? "bg-primary text-primary-foreground"
                                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                )}
                            >
                                <item.icon className="h-5 w-5" />
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>
            </aside>
        </>
    );
}
