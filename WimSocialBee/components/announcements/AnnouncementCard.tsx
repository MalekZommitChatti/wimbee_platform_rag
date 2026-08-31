"use client";

import React from "react";
import { format } from "date-fns";
import { Megaphone } from "lucide-react";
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
  const isUrgent = priority === "urgent";
  const isImportant = priority === "important";

  return (
    <article 
      className={`group relative overflow-hidden rounded-2xl border bg-card transition-all duration-300 hover:shadow-md ${
        isUrgent 
          ? "border-red-500/30 dark:border-red-500/40 shadow-sm" 
          : isImportant 
          ? "border-amber-500/30 dark:border-amber-500/40 shadow-sm" 
          : "border-blue-500/20 dark:border-blue-500/25"
      }`}
    >
      {/* Top Announcement Header Bar */}
      <div 
        className={`flex items-center justify-between px-4 py-2 text-[11px] font-bold uppercase tracking-wider border-b ${
          isUrgent 
            ? "bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-300" 
            : isImportant 
            ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300" 
            : "bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-300"
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Megaphone className="h-3.5 w-3.5 shrink-0" />
          <span>Announcement</span>
          {priority && priority !== "normal" && (
            <span 
              className={`inline-flex items-center rounded-full px-1.5 py-0.2 text-[10px] font-semibold uppercase ${style.badgeBg} ${style.badgeText} border border-current/20`}
            >
              {style.label}
            </span>
          )}
        </div>

        {published_at && (
          <time className="shrink-0 text-[11px] text-muted-foreground font-medium">
            {format(new Date(published_at), "MMM d, yyyy")}
          </time>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {/* Groups target badge if targeted */}
        {target_audience === "groups" && groups && groups.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
            {groups.map((g) => (
              <span
                key={g.id}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold bg-secondary text-foreground border border-border"
              >
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: g.color || '#3b82f6' }} />
                {g.name}
              </span>
            ))}
          </div>
        )}

        <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
          {title}
        </h3>

        <div
          className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/90 ${
            compact ? "line-clamp-2" : ""
          }`}
        >
          {content}
        </div>
      </div>
    </article>
  );
}