import React from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { checkAccessOrAdmin } from "@/actions/role";
import ForbiddenPage from "@/app/forbidden/page";
import { ModerationDashboard } from "@/components/admin/ModerationDashboard";
import { getModerationFlags, getModerationStats } from "@/actions/moderation";
import { ShieldAlert, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  const allowed = await checkAccessOrAdmin("admin.moderation");
  if (!allowed) return <ForbiddenPage />;

  const [flagsRes, stats] = await Promise.all([
    getModerationFlags({ status: "pending", limit: 50 }),
    getModerationStats(),
  ]);

  return (
    <ProtectedRoute requireAdmin={true}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                  AI Content Moderation
                </h1>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Review and manage AI-flagged posts, comments, polls, and announcements.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground bg-secondary/50 px-3 py-2 rounded-xl border border-border">
            <Sparkles className="h-4 w-4 text-primary animate-pulse" />
            <span>OpenAI Safety Engine + Heuristic Scanner Active</span>
          </div>
        </div>

        {/* Interactive Moderation Dashboard */}
        <ModerationDashboard
          initialFlags={flagsRes.flags}
          initialStats={stats}
        />
      </div>
    </ProtectedRoute>
  );
}
