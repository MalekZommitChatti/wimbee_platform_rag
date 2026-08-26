import React from "react";
import Link from "next/link";
import { announcementService } from "@/services/AnnouncementService";
import AnnouncementCard from "@/components/announcements/AnnouncementCard";

export default async function AnnouncementsPage() {
  const announcements = await announcementService.getAll(0, 200);

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      {/* Header */}
      <div className="mb-10">
        <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {announcements.length} update{announcements.length === 1 ? "" : "s"}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Announcements
        </h1>
        <p className="mt-1.5 text-muted-foreground">
          Everything that's currently live, newest first.
        </p>
      </div>

      {/* Empty */}
      {announcements.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <p className="font-medium text-foreground">
            Nothing to see here yet
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Check back later for updates.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {announcements.map((announcement) => (
            <Link
              key={announcement.id}
              href={`/announcements/${announcement.id}`}
              className="block transition-transform duration-200 hover:-translate-y-0.5"
            >
              <AnnouncementCard announcement={announcement} compact />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}