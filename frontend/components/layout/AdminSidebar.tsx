"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    LayoutDashboard,
    Users,
    Briefcase,
    CheckSquare,
    Menu,
    X,
    Settings,
    Clock,
    Activity,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

type SidebarItem =
    | { type: "link"; title: string; href: string; icon: React.ElementType }
    | { type: "group"; label: string };

const sidebarItems: SidebarItem[] = [
    {
        type: "link",
        title: "Dashboard",
        href: "/admin_dashboard",
        icon: LayoutDashboard,
    },
    { type: "group", label: "Users" },
    {
        type: "link",
        title: "Contributors",
        href: "/admin_dashboard/employees",
        icon: Users,
    },
    {
        type: "link",
        title: "Clients",
        href: "/admin_dashboard/clients",
        icon: Briefcase,
    },
    { type: "group", label: "Work" },
    {
        type: "link",
        title: "Jobs",
        href: "/admin_dashboard/jobs",
        icon: Briefcase,
    },
    {
        type: "link",
        title: "Processes",
        href: "/admin_dashboard/processes",
        icon: Settings,
    },
    {
        type: "link",
        title: "Assigned Processes",
        href: "/admin_dashboard/assignments",
        icon: Users,
    },
    { type: "group", label: "Reports" },
    {
        type: "link",
        title: "Time Tracking",
        href: "/admin_dashboard/time-tracking",
        icon: Clock,
    },
    {
        type: "link",
        title: "Activity Log",
        href: "/admin_dashboard/activity",
        icon: Activity,
    },
];

export function AdminSidebar() {
    const pathname = usePathname();
    const { canAssignWork } = useAuth();
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const itemsFiltered = useMemo(
        () =>
            sidebarItems.filter(
                (item) =>
                    !(item.type === "link" && item.title === "Assigned Processes" && !canAssignWork)
            ),
        [canAssignWork]
    );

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
                    "fixed top-0 left-0 z-40 h-screen w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300",
                    isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                )}
            >
                <div className="flex flex-col h-full">
                    {/* Header */}
                    <div className="p-6 border-b">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                                <CheckSquare className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h2 className="font-bold text-lg">Task Manager</h2>
                                <p className="text-xs text-muted-foreground">Admin Panel</p>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 overflow-y-auto">
                        {itemsFiltered.map((item, index) => {
                            if (item.type === "group") {
                                return (
                                    <p
                                        key={`group-${index}`}
                                        className="text-xs uppercase tracking-wide text-muted-foreground px-2 pt-4 pb-1"
                                    >
                                        {item.label}
                                    </p>
                                );
                            }

                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setIsMobileOpen(false)}
                                    className={cn(
                                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                                        isActive
                                            ? "bg-primary text-primary-foreground"
                                            : "hover:bg-accent hover:text-accent-foreground"
                                    )}
                                >
                                    <item.icon className="h-4 w-4" />
                                    <span>{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Footer - Removed redundant logout (present in Header) */}
                </div>
            </aside>
        </>
    );
}
