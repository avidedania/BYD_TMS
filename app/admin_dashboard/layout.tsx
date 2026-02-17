import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { DashboardFooter } from "@/components/layout/DashboardFooter";

export default function AdminDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="admin">
            <div className="flex min-h-screen pb-7">
                <AdminSidebar />
                <div className="flex-1 lg:ml-64 flex flex-col">
                    <DashboardHeader />
                    <main className="flex-1 p-6">
                        {children}
                    </main>
                </div>
            </div>
            <DashboardFooter />
        </ProtectedRoute>
    );
}
