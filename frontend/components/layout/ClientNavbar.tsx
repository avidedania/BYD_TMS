"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Briefcase, BarChart3, Home, User, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";
import { BackButton } from "@/components/layout/BackButton";

const navigation = [
    { name: "Home", href: "/client_dashboard", icon: Home },
    { name: "My Jobs", href: "/client_dashboard/jobs", icon: Briefcase },
    { name: "Time Reports", href: "/client_dashboard/time-reports", icon: BarChart3 },
    { name: "Profile", href: "/client_dashboard/profile", icon: User },
];

const pathTitles: Record<string, { title: string; description?: string }> = {
    "/client_dashboard": { title: "Home", description: "Overview of your projects" },
    "/client_dashboard/jobs": { title: "My Jobs", description: "View and track your projects" },
    "/client_dashboard/time-reports": { title: "Time Reports", description: "Time spent by process" },
    "/client_dashboard/profile": { title: "Profile", description: "Account settings" },
};

export function ClientNavbar() {
    const pathname = usePathname();
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const getPageTitle = () => {
        const match = pathTitles[pathname];
        if (match) return match.title;

        const segments = pathname.split("/").filter(Boolean);
        if (segments.length === 0) return "Home";

        const last = segments[segments.length - 1];
        return last.charAt(0).toUpperCase() + last.slice(1).replace(/-/g, " ");
    };

    const getDescription = () => {
        return pathTitles[pathname]?.description;
    };

    const pageTitle = getPageTitle();
    const pageDescription = getDescription();
    const showBack = pathname !== "/client_dashboard";

    return (
        <>
            <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-4 sm:px-6 shadow-sm">
                {/* Left: Back + Logo + Titles */}
                {showBack && <BackButton href="/client_dashboard" />}
                <div className="flex items-center gap-3 mr-2 sm:mr-6">
                    <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                        <Briefcase className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <div className="hidden xs:flex flex-col">
                        <span className="text-xs font-medium text-muted-foreground">
                            Task Manager
                        </span>
                        <span className="text-sm font-semibold leading-tight">
                            {pageTitle}
                        </span>
                        {pageDescription && (
                            <span className="hidden md:inline text-[10px] text-muted-foreground leading-tight mt-0.5">
                                {pageDescription}
                            </span>
                        )}
                    </div>
                </div>

                {/* Desktop Navigation Links */}
                <nav className="hidden md:flex items-center gap-1">
                    {navigation.map((item) => {
                        const isActive = item.href === "/client_dashboard"
                            ? pathname === item.href
                            : pathname === item.href || pathname?.startsWith(item.href + "/");
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={cn(
                                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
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

                {/* Right side - Actions + Mobile Menu Toggle */}
                <div className="ml-auto flex items-center gap-2 sm:gap-3">
                    {/* Mobile nav toggle */}
                    <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-md border bg-background p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground md:hidden"
                        onClick={() => setIsMobileOpen((open) => !open)}
                        aria-label="Toggle navigation menu"
                    >
                        {isMobileOpen ? (
                            <X className="h-4 w-4" />
                        ) : (
                            <Menu className="h-4 w-4" />
                        )}
                    </button>

                    <ThemeToggle />
                    <NotificationBell />
                    <UserNav />
                </div>
            </header>

            {/* Mobile Navigation Menu */}
            {isMobileOpen && (
                <div className="md:hidden border-b bg-background px-4 py-2 shadow-sm">
                    <nav className="flex flex-col gap-1">
                        {navigation.map((item) => {
                            const isActive = item.href === "/client_dashboard"
                                ? pathname === item.href
                                : pathname === item.href || pathname?.startsWith(item.href + "/");
                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    onClick={() => setIsMobileOpen(false)}
                                    className={cn(
                                        "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                                        isActive
                                            ? "bg-primary text-primary-foreground"
                                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                    )}
                                >
                                    <item.icon className="h-4 w-4" />
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>
            )}
        </>
    );
}
