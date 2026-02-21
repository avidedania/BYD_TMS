"use client";

import { UserProfile } from "@/components/profile/UserProfile";

export default function ClientProfilePage() {
    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="mb-6">
                <h1 className="text-2xl font-bold">Profile</h1>
                <p className="text-muted-foreground">Manage your account and password</p>
            </div>
            <UserProfile />
        </div>
    );
}
