import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { UserManagement } from "@/components/admin/UserManagement";
import { checkAccessOrAdmin } from "@/actions/role";
import ForbiddenPage from "@/app/forbidden/page";

export default async function UserManagementPage() {
    const allowed = await checkAccessOrAdmin('admin.users');
    if (!allowed) return <ForbiddenPage />;

    return (
        <ProtectedRoute requireAdmin={true}>
            <div className="px-6 py-8 space-y-8 max-w-6xl mx-auto">
                <UserManagement />
            </div>
        </ProtectedRoute>
    );
}
