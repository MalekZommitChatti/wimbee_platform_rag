"use client";

import React, { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowLeft,
  Megaphone,
  Calendar,
  Clock,
  User as UserIcon,
  Share2,
  Copy,
  Check,
  Building2,
  Users,
  ShieldAlert,
  Sparkles,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { Announcement } from "@/actions/announcement";
import { getPriorityStyle } from "@/lib/announcement-theme";

interface AnnouncementDetailViewProps {
  announcement: Announcement;
  currentUserRole?: string;
}

export default function AnnouncementDetailView({
  announcement,
  currentUserRole,
}: AnnouncementDetailViewProps) {
  const [copied, setCopied] = useState(false);

  const {
    id,
    title,
    content,
    priority,
    published_at,
    created_at,
    expires_at,
    target_audience,
    groups,
    author,
  } = announcement;

  const style = getPriorityStyle(priority);
  const isUrgent = priority === "urgent";
  const isImportant = priority === "important";
  const isAdmin = currentUserRole?.toLowerCase() === "admin";

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const formattedDate = published_at
    ? format(new Date(published_at), "EEEE, MMMM d, yyyy 'at' h:mm a")
    : created_at
    ? format(new Date(created_at), "EEEE, MMMM d, yyyy 'at' h:mm a")
    : "Recently published";

  const authorName = author?.name || "Corporate Communications";
  const authorRole = author?.jobTitle || "Official Publisher";
  const authorAvatar =
    author?.image ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${author?.email || authorName}`;

  // Helper to determine if content contains HTML tags
  const isHtml = /<[a-z][\s\S]*>/i.test(content || "");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* 1. Breadcrumb & Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <nav className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Link
            href="/"
            className="transition-colors hover:text-foreground"
          >
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
          <Link
            href="/announcements"
            className="transition-colors hover:text-foreground"
          >
            Announcements
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
          <span className="max-w-[200px] truncate text-foreground font-semibold sm:max-w-xs">
            {title}
          </span>
        </nav>

        <div className="flex items-center gap-2">
          {/* Back to all */}
          <Link
            href="/announcements"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-all hover:bg-secondary shadow-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Announcements</span>
          </Link>

          {/* Copy link */}
          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-secondary hover:text-foreground shadow-sm"
            title="Copy announcement link"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Share Link</span>
              </>
            )}
          </button>

          {/* Admin Edit Shortcut */}
          {isAdmin && (
            <Link
              href="/admin/announcements"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-all hover:bg-primary/20"
            >
              <span>Manage in Admin</span>
            </Link>
          )}
        </div>
      </div>

      {/* 2. Main Announcement Detail Card */}
      <article
        className={`group relative overflow-hidden rounded-3xl border bg-card shadow-sm transition-all duration-300 ${
          isUrgent
            ? "border-red-500/30 dark:border-red-500/40 shadow-red-500/5"
            : isImportant
            ? "border-amber-500/30 dark:border-amber-500/40 shadow-amber-500/5"
            : "border-border shadow-black/5"
        }`}
      >
        {/* Priority Banner Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs font-bold uppercase tracking-wider border-b ${
            isUrgent
              ? "bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-300"
              : isImportant
              ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300"
              : "bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-300"
          }`}
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Megaphone className="h-4 w-4 shrink-0" />
              <span>Company Announcement</span>
            </div>

            {/* Priority Badge */}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${style.badgeBg} ${style.badgeText} border border-current/20 shadow-xs`}
            >
              {(isUrgent || isImportant) && (
                <span className={`h-1.5 w-1.5 rounded-full ${style.bar} animate-pulse`} />
              )}
              {style.label}
            </span>
          </div>

          {/* Target Audience Pill */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {target_audience === "groups" && groups && groups.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground lowercase">audience:</span>
                {groups.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold bg-card text-foreground border border-border/80 shadow-2xs"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: g.color || "#3b82f6" }}
                    />
                    {g.name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-card/80 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border/60">
                <Users className="h-3 w-3" />
                All Employees
              </span>
            )}
          </div>
        </div>

        {/* Header Content Section: Title & Publisher Info */}
        <div className="border-b border-border/50 bg-gradient-to-b from-card to-secondary/15 p-6 sm:p-8">
          {/* Title */}
          <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl lg:text-4xl leading-tight">
            {title}
          </h1>

          {/* Publisher & Date Metadata Row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border/40">
            {/* Publisher info */}
            <div className="flex items-center gap-3.5">
              <img
                src={authorAvatar}
                alt={authorName}
                className="h-12 w-12 rounded-2xl object-cover ring-2 ring-border shadow-xs"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground sm:text-base">
                    {authorName}
                  </span>
                  <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                    Publisher
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{authorRole}</p>
              </div>
            </div>

            {/* Publication Timestamp */}
            <div className="flex flex-col sm:items-end text-xs text-muted-foreground gap-1">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                <span>{formattedDate}</span>
              </div>
              {expires_at && (
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>Expires {format(new Date(expires_at), "MMM d, yyyy")}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Announcement Body Content - DISPLAYED EXACTLY ONCE */}
        <div className="p-6 sm:p-8 lg:p-10">
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            {isHtml ? (
              <div
                className="text-base sm:text-lg leading-relaxed text-foreground/90 space-y-4"
                dangerouslySetInnerHTML={{ __html: content }}
              />
            ) : (
              <div className="text-base sm:text-lg leading-relaxed text-foreground/90 whitespace-pre-wrap font-sans">
                {content}
              </div>
            )}
          </div>
        </div>

        {/* Card Footer Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-secondary/30 px-6 py-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary/70" />
            <span>Wimbee Internal Communications</span>
          </div>

          <div className="flex items-center gap-2 font-medium">
            <span>Official post ID: <code className="font-mono text-[11px] text-foreground/80">{id.slice(0, 8)}</code></span>
          </div>
        </div>
      </article>
    </div>
  );
}
