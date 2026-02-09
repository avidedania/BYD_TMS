import { ClientSidebar } from "@/components/layout/ClientSidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

export default function ClientDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="client">
            <div className="flex min-h-screen">
                <ClientSidebar />
                <div className="flex-1 lg:ml-64 flex flex-col">
                    <DashboardHeader />
                    <main className="flex-1 p-6">
                        {children}
                    </main>
                </div>
            </div>
        </ProtectedRoute>
    );
}
