import React from "react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getUserRequests, checkUserRequestAdminAccess } from "@/actions/request";
import RequestDeskView from "@/components/requests/RequestDeskView";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  const [userRequests, isAdminOrTopManagement] = await Promise.all([
    getUserRequests(),
    checkUserRequestAdminAccess(),
  ]);

  return (
    <RequestDeskView
      initialUserRequests={userRequests}
      isAdminOrTopManagement={isAdminOrTopManagement}
      currentUser={{
        name: session.user.name || undefined,
        email: session.user.email || undefined,
        image: session.user.image || undefined,
      }}
    />
  );
}
