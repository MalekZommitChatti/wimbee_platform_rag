import ForbiddenPage from "@/app/forbidden/page";
import { checkAccessOrAdmin } from "@/actions/role";

export default async function InnovationLabPage() {
    const allowed = await checkAccessOrAdmin('innovation');
    if (!allowed) return <ForbiddenPage />;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight">Innovation Lab</h1>
            </div>
            <div className="rounded-xl border bg-card text-card-foreground shadow p-6">
                <p className="text-muted-foreground">This module is under development.</p>
            </div>
        </div>
    );
}
