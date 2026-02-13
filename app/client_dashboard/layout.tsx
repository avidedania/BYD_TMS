import { ClientNavbar } from "@/components/layout/ClientNavbar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

export default function ClientDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="client">
            <div className="flex flex-col min-h-screen">
                <ClientNavbar />
                <main className="flex-1">
                    {children}
                </main>
            </div>
        </ProtectedRoute>
    );
}
