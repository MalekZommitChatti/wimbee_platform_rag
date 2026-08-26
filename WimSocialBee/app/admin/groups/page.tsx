import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { GroupManagement } from "@/components/admin/GroupManagement";
import { checkAccessOrAdmin } from "@/actions/role";
import ForbiddenPage from "@/app/forbidden/page";

export default async function AdminGroupsPage() {
    const allowed = await checkAccessOrAdmin('admin.groups');
    if (!allowed) return <ForbiddenPage />;

    return (
        <ProtectedRoute requireAdmin={true}>
            <div className="px-4 sm:px-6 py-8 space-y-8 max-w-6xl mx-auto">
                <GroupManagement />
            </div>
        </ProtectedRoute>
    );
}
