import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { ClientHeader } from "@/components/layout/ClientHeader";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardFooter } from "@/components/layout/DashboardFooter";

export default function ClientDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="client">
            <div className="flex min-h-screen pb-7">
                <ClientSidebar />
                <div className="flex-1 lg:ml-64 flex flex-col">
                    <ClientHeader />
                    <main className="flex-1 p-4 sm:p-6">
                        {children}
                    </main>
                </div>
            </div>
            <DashboardFooter />
        </ProtectedRoute>
    );
}
