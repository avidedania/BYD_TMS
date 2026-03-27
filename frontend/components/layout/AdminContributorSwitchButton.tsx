"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const TARGET_CONTRIBUTOR_EMAIL = "jitesh@bydesigner.in";
const ALLOWED_ADMIN_EMAIL = "admin@jbtm.com";

export function AdminContributorSwitchButton() {
    const { user, isImpersonating, impersonateAsContributor, restoreAdminFromImpersonation } = useAuth();
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);

    if (!user || user.role !== "admin" || user.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
        return null;
    }

    const handleSwitch = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/employees?search=${encodeURIComponent(TARGET_CONTRIBUTOR_EMAIL)}`, {
                credentials: "include",
            });
            const data = await res.json();
            if (!data.success) {
                throw new Error(data.error || "Could not load contributor.");
            }
            const contributor = (data.data || []).find(
                (e: any) => (e.email || "").toLowerCase() === TARGET_CONTRIBUTOR_EMAIL
            );
            if (!contributor) {
                throw new Error(`Contributor ${TARGET_CONTRIBUTOR_EMAIL} not found.`);
            }
            impersonateAsContributor(contributor);
        } catch (error: any) {
            toast({
                title: "Switch failed",
                description: error.message || "Could not switch to contributor mode.",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    if (isImpersonating) {
        return (
            <Button variant="secondary" size="sm" onClick={restoreAdminFromImpersonation}>
                Back to Admin
            </Button>
        );
    }

    return (
        <Button variant="outline" size="sm" onClick={handleSwitch} disabled={loading}>
            {loading ? "Switching..." : "Switch to Contributor"}
        </Button>
    );
}
