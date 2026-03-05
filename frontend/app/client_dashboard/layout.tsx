import { ClientNavbar } from "@/components/layout/ClientNavbar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardFooter } from "@/components/layout/DashboardFooter";

export default function ClientDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="client">
            <div className="flex min-h-screen pb-7 flex-col">
                <ClientNavbar />
                <main className="flex-1 p-4 sm:p-6">
                    {children}
                </main>
            </div>
            <DashboardFooter />
        </ProtectedRoute>
    );
}
