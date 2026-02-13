import { ContributorSidebar } from "@/components/layout/ContributorSidebar";
import { ContributorHeader } from "@/components/layout/ContributorHeader";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

export default function ContributorDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="contributor">
            <div className="flex min-h-screen">
                <ContributorSidebar />
                <div className="flex-1 lg:ml-64 flex flex-col">
                    <ContributorHeader />
                    <main className="flex-1 p-6">
                        {children}
                    </main>
                </div>
            </div>
        </ProtectedRoute>
    );
}
