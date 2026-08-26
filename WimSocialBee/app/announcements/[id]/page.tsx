import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { announcementService } from "@/services/AnnouncementService";
import AnnouncementCard from "@/components/announcements/AnnouncementCard";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AnnouncementDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const announcement = await announcementService.getById(id);

  if (!announcement) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link
        href="/announcements"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="M12.5 15 7.5 10l5-5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        All announcements
      </Link>

      <AnnouncementCard announcement={announcement} />

      <article className="prose prose-neutral mt-6 max-w-none rounded-xl border bg-card p-6 dark:prose-invert sm:p-8">
        <div
          dangerouslySetInnerHTML={{
            __html: announcement.content,
          }}
        />
      </article>
    </div>
  );
}