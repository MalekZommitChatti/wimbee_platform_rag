import ForbiddenPage from "@/app/forbidden/page";
import AIToolsClient from "@/components/ai/AIToolsClient";
import { checkAccessOrAdmin } from "@/actions/role";

export default async function AIToolsPage() {
    const allowed = await checkAccessOrAdmin('tools');
    if (!allowed) return <ForbiddenPage />;

    return <AIToolsClient />;
}
