import React from "react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ForbiddenPage from "@/app/forbidden/page";
import {
  getAllRequestsAdmin,
  getRequestStats,
  checkUserRequestAdminAccess,
} from "@/actions/request";
import AdminRequestsView from "@/components/admin/AdminRequestsView";
import { Inbox, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminRequestsPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/login");
  }

  const isAllowed = await checkUserRequestAdminAccess();
  if (!isAllowed) {
    return <ForbiddenPage />;
  }

  const [requestsRes, stats] = await Promise.all([
    getAllRequestsAdmin({ status: "all", limit: 100 }),
    getRequestStats(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Inbox className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                User Requests Management
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Review, prioritize, respond to, and resolve all company user inquiries and anonymous reports.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground bg-secondary/50 px-3 py-2 rounded-2xl border border-border">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Top Management & Admin Access Active</span>
        </div>
      </div>

      {/* Admin Requests View */}
      <AdminRequestsView
        initialRequests={requestsRes.requests}
        initialStats={stats}
      />
    </div>
  );
}
