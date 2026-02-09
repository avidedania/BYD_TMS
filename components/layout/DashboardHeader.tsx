"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";

export function DashboardHeader() {
    const pathname = usePathname();

    // Simple breadcrumb logic or title generation
    const getPageTitle = () => {
        const segments = pathname.split('/').filter(Boolean);
        if (segments.length === 0) return "Dashboard";

        // Return the last segment formatted
        const lastSegment = segments[segments.length - 1];
        return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1).replace(/-/g, ' ');
    };

    return (
        <header className="flex h-16 items-center gap-4 border-b bg-background px-6">
            {/* Left side - Page Title / Breadcrumbs */}
            <div className="flex items-center gap-4">
                <h1 className="text-lg font-semibold md:text-xl">
                    {getPageTitle()}
                </h1>
            </div>

            {/* Right side - Actions */}
            <div className="ml-auto flex items-center gap-4">
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>
        </header>
    );
}
