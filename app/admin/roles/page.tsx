import { RoleManagement } from "@/components/admin/RoleManagement";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Role Management - WimSocialBee",
    description: "Manage system roles and feature access.",
};

export default function RolesPage() {
    return (
        <div className="container mx-auto p-8">
            <RoleManagement />
        </div>
    );
}
