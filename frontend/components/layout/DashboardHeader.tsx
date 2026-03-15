"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";
import { BackButton } from "@/components/layout/BackButton";

interface DashboardHeaderProps {
    title?: string;
    description?: string;
    children?: React.ReactNode;
}

export function DashboardHeader({ title, description, children }: DashboardHeaderProps) {
    const pathname = usePathname();

    // Simple breadcrumb logic or title generation
    const getPageTitle = () => {
        if (title) return title;

        const segments = pathname.split('/').filter(Boolean);
        if (segments.length === 0) return "Dashboard";

        // Return the last segment formatted
        const lastSegment = segments[segments.length - 1];
        return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1).replace(/-/g, ' ');
    };

    const showBack = pathname !== "/admin_dashboard";

    return (
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-6 shadow-sm">
            {/* Left side - Back + Page Title */}
            {showBack && <BackButton href="/admin_dashboard" />}
            <div className="flex flex-col justify-center">
                <h1 className="text-lg font-semibold md:text-xl leading-none">
                    {getPageTitle()}
                </h1>
                {description && (
                    <p className="text-xs text-muted-foreground mt-1">
                        {description}
                    </p>
                )}
            </div>

            {/* Right side - Actions */}
            <div className="ml-auto flex items-center gap-4">
                {children}
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>
        </header>
    );
}
