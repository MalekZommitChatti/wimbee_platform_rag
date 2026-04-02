"use client";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { UserManagement } from "@/components/admin/UserManagement";

export default function UserManagementPage() {
    return (
        <ProtectedRoute requireAdmin={true}>
            <UserManagement />
        </ProtectedRoute>
    );
}
