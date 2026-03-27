"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";
import { BackButton } from "@/components/layout/BackButton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

interface ContributorHeaderProps {
    title?: string;
    description?: string;
    children?: React.ReactNode;
}

export function ContributorHeader({ title, description, children }: ContributorHeaderProps) {
    const pathname = usePathname();
    const { isImpersonating, restoreAdminFromImpersonation } = useAuth();

    // Simple breadcrumb logic or title generation
    const getPageTitle = () => {
        if (title) return title;

        const segments = pathname.split('/').filter(Boolean);
        if (segments.length === 0) return "Dashboard";

        // Return the last segment formatted
        const lastSegment = segments[segments.length - 1];
        return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1).replace(/-/g, ' ');
    };

    const showBack = pathname !== "/contributor_dashboard";

    return (
        <header className="sticky top-0 z-30 flex h-16 min-h-16 items-center gap-2 border-b bg-background px-4 shadow-sm max-lg:pl-14 sm:gap-4 sm:px-6">
            {/* Left side - Back + Page Title */}
            {showBack && <BackButton href="/contributor_dashboard" />}
            <div className="flex min-w-0 flex-1 flex-col justify-center">
                <h1 className="truncate text-lg font-semibold md:text-xl leading-none">
                    {getPageTitle()}
                </h1>
                {description && (
                    <p className="truncate text-xs text-muted-foreground mt-1">
                        {description}
                    </p>
                )}
            </div>

            {/* Right side - Actions */}
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
                {children}
                {isImpersonating && (
                    <Button variant="secondary" size="sm" onClick={restoreAdminFromImpersonation}>
                        Back to Admin
                    </Button>
                )}
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>
        </header>
    );
}
