"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Briefcase, BarChart3, Home, User } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";

const navigation = [
    { name: "Dashboard", href: "/client_dashboard", icon: Home },
    { name: "My Jobs", href: "/client_dashboard/jobs", icon: Briefcase },
    { name: "Time Reports", href: "/client_dashboard/time-reports", icon: BarChart3 },
    { name: "Profile", href: "/client_dashboard/profile", icon: User },
];

export function ClientNavbar() {
    const pathname = usePathname();

    return (
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-6 shadow-sm">
            {/* Logo */}
            <div className="flex items-center gap-2 mr-8">
                <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="font-semibold hidden sm:inline">Task Manager</span>
            </div>

            {/* Navigation Links */}
            <nav className="flex items-center gap-1">
                {navigation.map((item) => {
                    const isActive = item.href === "/client_dashboard"
                        ? pathname === item.href
                        : pathname === item.href || pathname?.startsWith(item.href + "/");
                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                                isActive
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                            )}
                        >
                            <item.icon className="h-4 w-4" />
                            <span className="hidden sm:inline">{item.name}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Right side - Actions */}
            <div className="ml-auto flex items-center gap-3">
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>
        </header>
    );
}
