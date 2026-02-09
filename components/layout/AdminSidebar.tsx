"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import {
    LayoutDashboard,
    Users,
    Briefcase,
    CheckSquare,
    Menu,
    X,
    ChevronDown,
    ChevronRight,
    LogOut,
    Settings,
    Clock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface NavItem {
    title: string;
    href?: string;
    icon: React.ElementType;
    children?: NavItem[];
}

const navItems: NavItem[] = [
    {
        title: "Dashboard",
        href: "/admin_dashboard",
        icon: LayoutDashboard,
    },
    {
        title: "Users",
        icon: Users,
        children: [
            {
                title: "Employees",
                href: "/admin_dashboard/employees",
                icon: Users,
            },
            {
                title: "Clients",
                href: "/admin_dashboard/clients",
                icon: Briefcase,
            },
        ],
    },
    {
        title: "Jobs",
        href: "/admin_dashboard/jobs",
        icon: Briefcase,
    },
    {
        title: "Tasks",
        href: "/admin_dashboard/tasks",
        icon: CheckSquare,
    },
    {
        title: "Processes",
        href: "/admin_dashboard/processes",
        icon: Settings,
    },
    {
        title: "Time Tracking",
        href: "/admin_dashboard/time-tracking",
        icon: Clock,
    },
];

export function AdminSidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [expandedItems, setExpandedItems] = useState<string[]>(["Users"]);

    const toggleExpanded = (title: string) => {
        setExpandedItems((prev) =>
            prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
        );
    };

    const handleLogout = async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/login");
    };

    const NavLink = ({ item }: { item: NavItem }) => {
        const isActive = pathname === item.href;
        const isExpanded = expandedItems.includes(item.title);
        const hasChildren = item.children && item.children.length > 0;

        if (hasChildren) {
            return (
                <div>
                    <button
                        onClick={() => toggleExpanded(item.title)}
                        className={cn(
                            "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                            "hover:bg-accent hover:text-accent-foreground"
                        )}
                    >
                        <div className="flex items-center gap-3">
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                        </div>
                        {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                        ) : (
                            <ChevronRight className="h-4 w-4" />
                        )}
                    </button>
                    {isExpanded && (
                        <div className="ml-4 mt-1 space-y-1">
                            {item.children?.map((child) => (
                                <Link
                                    key={child.href}
                                    href={child.href!}
                                    onClick={() => setIsMobileOpen(false)}
                                    className={cn(
                                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                                        pathname === child.href
                                            ? "bg-primary text-primary-foreground"
                                            : "hover:bg-accent hover:text-accent-foreground"
                                    )}
                                >
                                    <child.icon className="h-4 w-4" />
                                    <span>{child.title}</span>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            );
        }

        return (
            <Link
                href={item.href!}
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
    };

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
                    "fixed top-0 left-0 z-40 h-screen w-64 bg-background border-r transition-transform duration-300",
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
                    <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                        {navItems.map((item) => (
                            <NavLink key={item.title} item={item} />
                        ))}
                    </nav>

                    {/* Footer */}
                    <div className="p-4 border-t space-y-2">
                        <div className="flex items-center justify-between px-3 py-2">
                            {/* Removed ThemeToggle and NotificationBell (moved to Header) */}
                        </div>
                        <Button
                            variant="ghost"
                            className="w-full justify-start"
                            onClick={handleLogout}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Logout
                        </Button>
                    </div>
                </div>
            </aside>
        </>
    );
}
