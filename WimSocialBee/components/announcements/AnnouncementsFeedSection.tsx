"use client";

import React, { useEffect, useState } from "react";
import AnnouncementCard from "./AnnouncementCard";
import { announcementService } from "@/services/AnnouncementService";

export default function AnnouncementsFeedSection() {
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    announcementService
      .getLatest(3)
      .then((res) => {
        if (mounted) {
          setAnnouncements(res || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || "Couldn't load announcements.");
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!loading && !error && !announcements?.length) return null;

  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4 text-muted-foreground"
          >
            <path
              d="M2.5 10a7.5 7.5 0 0 1 15 0M5 10a5 5 0 0 1 10 0M10 10a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8ZM10 11.8V17"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          Announcements
        </h4>

        <a
          href="/announcements"
          className="text-sm font-medium text-primary transition-opacity hover:opacity-80"
        >
          View all &rarr;
        </a>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[86px] animate-pulse rounded-xl border bg-muted/40"
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {announcements.map((a) => (
            <AnnouncementCard key={a.id} announcement={a} compact />
          ))}
        </div>
      )}
    </div>
  );
}