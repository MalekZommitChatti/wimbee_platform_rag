import ForbiddenPage from "@/app/forbidden/page";
import AssistantClient from "@/components/ai/AssistantClient";
import { checkAccessOrAdmin } from "@/actions/role";

export default async function AssistantPage() {
    const allowed = await checkAccessOrAdmin('tools');
    if (!allowed) return <ForbiddenPage />;

    return <AssistantClient />;
}
