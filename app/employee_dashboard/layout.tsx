import { EmployeeSidebar } from "@/components/layout/EmployeeSidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardHeader } from "@/components/layout/DashboardHeader";

export default function EmployeeDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute requiredRole="employee">
            <div className="flex min-h-screen">
                <EmployeeSidebar />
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
