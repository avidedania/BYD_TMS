"use client";

import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { useRouter, usePathname } from "next/navigation";
import { User, Settings, LogOut } from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";

export function UserNav() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuth();
    const [profile, setProfile] = useState<any>(null);
    const [userType, setUserType] = useState<string>("");

    useEffect(() => {
        if (user) {
            fetchProfile();
        }
    }, [user]);

    // Re-fetch profile when navigating away from profile page (to pick up changes)
    useEffect(() => {
        if (user && !pathname?.includes('/profile')) {
            fetchProfile();
        }
    }, [pathname]);

    const fetchProfile = async () => {
        try {
            const headers: any = {};
            if (user?.id) {
                headers["x-user-id"] = user.id;
            }

            const response = await fetch("/api/profile", {
                headers: headers
            });
            const data = await response.json();
            console.log("UserNav: Profile response:", data);

            if (data.success) {
                setProfile(data.data);
                setUserType(data.data.user_type);
                console.log("UserNav: Set userType to:", data.data.user_type);
            } else {
                console.error("UserNav: API returned error:", data.error);
                // If profile is not found, the user ID is invalid (stale session)
                if (response.status === 404 || response.status === 401) {
                    console.warn("UserNav: Profile not found or unauthorized. Logging out...");
                    logout();
                }
            }
        } catch (error) {
            console.error("Error fetching profile for nav:", error);
        }
    };

    const handleLogout = async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/login");
    };

    const handleProfileClick = () => {
        console.log("UserNav: Profile clicked. current userType:", userType);

        let dashboardPrefix = "";

        if (userType) {
            // employee/contributor use contributor_dashboard (employee_dashboard was renamed)
            dashboardPrefix = userType === 'admin' ? '/admin_dashboard' :
                (userType === 'employee' || userType === 'contributor') ? '/contributor_dashboard' :
                    '/client_dashboard';
        } else {
            // Fallback: Try to derive from pathname
            console.warn("UserNav: No userType, attempting to derive from path:", pathname);
            if (pathname?.startsWith("/admin_dashboard")) dashboardPrefix = "/admin_dashboard";
            else if (pathname?.startsWith("/employee_dashboard") || pathname?.startsWith("/contributor_dashboard")) dashboardPrefix = "/contributor_dashboard";
            else if (pathname?.startsWith("/client_dashboard")) dashboardPrefix = "/client_dashboard";
        }

        if (dashboardPrefix) {
            const targetPath = `${dashboardPrefix}/profile`;
            console.log("UserNav: Navigating to:", targetPath);
            router.push(targetPath);
        } else {
            console.error("UserNav: Could not determine dashboard prefix. Navigation failed.");
            // Optional: Toast error here
        }
    };

    const getInitials = (name: string) => {
        return name
            ?.split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2) || "U";
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                    <Avatar className="h-8 w-8">
                        <AvatarImage src={profile?.profile_picture_url || undefined} alt={profile?.full_name || user?.full_name} />
                        <AvatarFallback>{getInitials(profile?.full_name || user?.full_name || "User")}</AvatarFallback>
                    </Avatar>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{profile?.full_name || user?.full_name || "User"}</p>
                        <p className="text-xs leading-none text-muted-foreground">
                            {profile?.email || user?.email}
                        </p>
                    </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem onClick={handleProfileClick}>
                        <User className="mr-2 h-4 w-4" />
                        <span>Profile</span>
                    </DropdownMenuItem>
                    {/* Add Settings if needed */}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
