"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { usePathname } from "next/navigation";

export function ThemeProvider({
    children,
    ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
    const pathname = usePathname();

    // Determine storage key based on path
    const getStorageKey = () => {
        if (pathname?.startsWith('/admin_dashboard')) return 'theme-admin';
        if (pathname?.startsWith('/employee_dashboard')) return 'theme-employee';
        if (pathname?.startsWith('/client_dashboard')) return 'theme-client';
        return 'theme-default';
    };

    // Force light theme on login and home page
    const forcedTheme = (pathname === '/login' || pathname === '/') ? 'light' : undefined;

    return (
        <NextThemesProvider
            {...props}
            storageKey={getStorageKey()}
            forcedTheme={forcedTheme}
            enableSystem={false} // improvements: disable system theme to avoid confusion with independent toggles? user asked for 'toggle button errors', simplifying might help.
        // Keeping enableSystem as per original for now but overriding key is the main goal.
        >
            {children}
        </NextThemesProvider>
    );
}
