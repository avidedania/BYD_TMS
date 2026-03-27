import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminOrAssignerRoute } from "@/components/auth/AdminOrAssignerRoute";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { DashboardFooter } from "@/components/layout/DashboardFooter";
import { AdminContributorSwitchButton } from "@/components/layout/AdminContributorSwitchButton";

export default function AdminDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <AdminOrAssignerRoute>
            <div className="flex min-h-screen min-w-0 pb-7">
                <AdminSidebar />
                <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
                    <DashboardHeader>
                        <AdminContributorSwitchButton />
                    </DashboardHeader>
                    <main className="min-w-0 flex-1 p-4 sm:p-6">
                        {children}
                    </main>
                </div>
            </div>
            <DashboardFooter />
        </AdminOrAssignerRoute>
    );
}
