"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Briefcase, BarChart3, LogOut, Workflow, Home, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const navigation = [
    { name: "Dashboard", href: "/client_dashboard", icon: Home },
    { name: "My Jobs", href: "/client_dashboard/jobs", icon: Briefcase },
    { name: "Time Reports", href: "/client_dashboard/time-reports", icon: BarChart3 },
    { name: "Processes", href: "/client_dashboard/processes", icon: Workflow },
];

export function ClientSidebar() {
    const pathname = usePathname();
    const [user, setUser] = useState<{ email: string; full_name?: string } | null>(null);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    useEffect(() => {
        const fetchUser = async () => {
            const supabase = createClient();

            // Get current user from auth
            const { data: { user: authUser } } = await supabase.auth.getUser();

            if (authUser) {
                // Fetch client details from clients table
                const { data: client } = await supabase
                    .from('clients')
                    .select('full_name, email')
                    .eq('id', authUser.id)
                    .single();

                if (client) {
                    setUser(client);
                } else {
                    // Fallback to auth email if client record not found
                    setUser({ email: authUser.email || 'client@example.com' });
                }
            }
        };

        fetchUser();
    }, []);

    // Get initials from name or email
    const getInitials = () => {
        if (user?.full_name) {
            return user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        }
        if (user?.email) {
            return user.email[0].toUpperCase();
        }
        return 'C';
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
                    "fixed top-0 left-0 z-40 h-screen w-64 bg-card border-r transition-transform duration-300",
                    isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                )}
            >
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="flex h-16 items-center border-b px-6">
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                                <Briefcase className="h-5 w-5 text-primary-foreground" />
                            </div>
                            <span className="font-semibold">Task Manager</span>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 space-y-1 px-3 py-4">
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
                                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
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

                    {/* User Section */}
                    <div className="border-t p-4">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
                                <span className="text-sm font-medium text-primary-foreground">{getInitials()}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{user?.full_name || 'Client'}</p>
                                <p className="text-xs text-muted-foreground truncate">{user?.email || 'Loading...'}</p>
                            </div>
                        </div>
                        <Link
                            href="/login"
                            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <LogOut className="h-4 w-4" />
                            Logout
                        </Link>
                    </div>
                </div>
            </aside>
        </>
    );
}
