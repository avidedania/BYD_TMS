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
            <div className="flex min-h-screen pb-7">
                <AdminSidebar />
                <div className="flex-1 lg:ml-64 flex flex-col">
                    <DashboardHeader>
                        <AdminContributorSwitchButton />
                    </DashboardHeader>
                    <main className="flex-1 p-4 sm:p-6">
                        {children}
                    </main>
                </div>
            </div>
            <DashboardFooter />
        </AdminOrAssignerRoute>
    );
}
