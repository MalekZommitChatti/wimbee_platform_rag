import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { getAnnouncementById } from "@/actions/announcement";
import AnnouncementDetailView from "@/components/announcements/AnnouncementDetailView";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!id) return { title: "Announcement | Wimbee Together" };

  const announcement = await getAnnouncementById(id);
  if (!announcement) {
    return {
      title: "Announcement Not Found | Wimbee Together",
    };
  }

  const snippet = announcement.content
    ? announcement.content.replace(/<[^>]*>?/gm, "").slice(0, 160)
    : "Company announcement";

  return {
    title: `${announcement.title} | Announcements | Wimbee Together`,
    description: snippet,
    openGraph: {
      title: announcement.title,
      description: snippet,
      type: "article",
    },
  };
}

export default async function AnnouncementDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const [announcement, session] = await Promise.all([
    getAnnouncementById(id),
    auth(),
  ]);

  if (!announcement) {
    notFound();
  }

  const userRole = (session?.user as any)?.role as string | undefined;

  return (
    <AnnouncementDetailView
      announcement={announcement}
      currentUserRole={userRole}
    />
  );
}