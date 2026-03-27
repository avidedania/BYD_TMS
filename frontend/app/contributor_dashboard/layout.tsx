import { ContributorSidebar } from "@/components/layout/ContributorSidebar";
import { ContributorHeader } from "@/components/layout/ContributorHeader";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardFooter } from "@/components/layout/DashboardFooter";
import { ContributorLayoutWrapper } from "@/components/contributor/ContributorLayoutWrapper";

export default function ContributorDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="contributor">
            <div className="flex min-h-screen min-w-0 pb-7">
                <ContributorSidebar />
                <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
                    <ContributorHeader />
                    <ContributorLayoutWrapper>
                        <main className="min-w-0 flex-1 p-4 sm:p-6">
                            {children}
                        </main>
                    </ContributorLayoutWrapper>
                </div>
            </div>
            <DashboardFooter />
        </ProtectedRoute>
    );
}
