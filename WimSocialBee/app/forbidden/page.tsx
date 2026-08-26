import { ShieldAlert } from "lucide-react";

export default function ForbiddenPage() {
    return (
        <div className="container mx-auto p-8">
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
                <ShieldAlert className="mx-auto h-12 w-12 text-rose-500 mb-4" />
                <h1 className="text-2xl font-bold">403 — Forbidden</h1>
                <p className="mt-2 text-muted-foreground">You do not have permission to access this page.</p>
            </div>
        </div>
    );
}
