"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNav } from "@/components/layout/UserNav";

interface ClientHeaderProps {
    title?: string;
    description?: string;
    children?: React.ReactNode;
}

const pathTitles: Record<string, { title: string; description?: string }> = {
    "/client_dashboard": { title: "Dashboard", description: "Overview of your projects" },
    "/client_dashboard/jobs": { title: "My Jobs", description: "View and track your projects" },
    "/client_dashboard/time-reports": { title: "Time Reports", description: "Time spent by process" },
    "/client_dashboard/profile": { title: "Profile", description: "Account settings" },
};

export function ClientHeader({ title, description, children }: ClientHeaderProps) {
    const pathname = usePathname();

    const getPageTitle = () => {
        if (title) return title;
        const match = pathTitles[pathname];
        if (match) return match.title;
        const segments = pathname.split("/").filter(Boolean);
        if (segments.length === 0) return "Dashboard";
        const last = segments[segments.length - 1];
        return last.charAt(0).toUpperCase() + last.slice(1).replace(/-/g, " ");
    };

    const getDescription = () => {
        if (description !== undefined) return description;
        return pathTitles[pathname]?.description;
    };

    const desc = getDescription();

    return (
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-6 shadow-sm">
            <div className="flex flex-col justify-center">
                <h1 className="text-lg font-semibold md:text-xl leading-none">
                    {getPageTitle()}
                </h1>
                {desc && (
                    <p className="text-xs text-muted-foreground mt-1">{desc}</p>
                )}
            </div>
            <div className="flex items-center gap-3 ml-auto">
                {children}
                <ThemeToggle />
                <NotificationBell />
                <UserNav />
            </div>
        </header>
    );
}
