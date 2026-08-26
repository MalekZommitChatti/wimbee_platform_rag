import { Metadata } from "next";
import { RoleManagement } from "@/components/admin/RoleManagement";
import ForbiddenPage from "@/app/forbidden/page";
import { checkAccessOrAdmin } from "@/actions/role";

export const metadata: Metadata = {
    title: "Role Management - WimSocialBee",
    description: "Manage system roles and feature access.",
};

export default async function RolesPage() {
    const allowed = await checkAccessOrAdmin('admin.roles');
    if (!allowed) {
        return <ForbiddenPage />;
    }

    return (
        <div className="container mx-auto p-8">
            <RoleManagement />
        </div>
    );
}
