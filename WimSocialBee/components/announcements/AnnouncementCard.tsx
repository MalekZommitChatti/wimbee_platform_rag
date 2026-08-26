"use client";

import React from "react";
import { format } from "date-fns";
import { getPriorityStyle } from "@/lib/announcement-theme";

type Announcement = {
  id: string;
  title: string;
  content: string;
  priority: string;
  published_at: string;
  is_published: boolean;
  target_audience?: "everyone" | "groups";
  groups?: { id: string; name: string; color: string }[];
};

type Props = {
  announcement: Announcement;
  compact?: boolean;
};

export default function AnnouncementCard({
  announcement,
  compact = false,
}: Props) {
  const { title, content, priority, published_at, is_published, target_audience, groups } =
    announcement;

  const style = getPriorityStyle(priority);

  return (
    <article className="group relative overflow-hidden rounded-xl border bg-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5">
      {/* Priority rail */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1 ${style.bar}`}
      />

      <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-5">
        <div className="flex min-w-0 items-center gap-2 flex-wrap">
          <span
            aria-hidden
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              is_published ? "bg-emerald-500" : "bg-muted-foreground/30"
            } ${is_published && priority === "urgent" ? "animate-pulse" : ""}`}
          />
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${style.badgeBg} ${style.badgeText}`}
          >
            {style.label}
          </span>

          {target_audience === "groups" && groups && groups.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              {groups.map((g) => (
                <span
                  key={g.id}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium bg-secondary/80 text-foreground border border-border"
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: g.color || '#3b82f6' }} />
                  {g.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {published_at && (
          <time className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
            {format(new Date(published_at), "MMM d, yyyy")}
          </time>
        )}
      </div>

      <div className="px-5 pb-5 pt-2">
        <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
          {title}
        </h3>

        <div
          className={`mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground ${
            compact ? "line-clamp-2" : ""
          }`}
        >
          {content}
        </div>
      </div>
    </article>
  );
}