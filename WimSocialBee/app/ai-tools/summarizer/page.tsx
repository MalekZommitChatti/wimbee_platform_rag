import ForbiddenPage from "@/app/forbidden/page";
import SummarizerClient from "@/components/ai/SummarizerClient";
import { checkAccessOrAdmin } from "@/actions/role";

export default async function SummarizerPage() {
    const allowed = await checkAccessOrAdmin('tools');
    if (!allowed) return <ForbiddenPage />;

    return <SummarizerClient />;
}
