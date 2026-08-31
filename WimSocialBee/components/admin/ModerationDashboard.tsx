"use client";

import React, { useState, useTransition } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Trash2,
  CheckCircle2,
  XCircle,
  Eye,
  Filter,
  RefreshCw,
  ExternalLink,
  Sparkles,
  Search,
  MessageSquare,
  FileText,
  Megaphone,
  User,
  Clock,
} from "lucide-react";
import {
  ModerationFlagRecord,
  ModerationStats,
  ModerationStatus,
  ModerationSeverity,
  ModerationContentType,
} from "@/lib/moderation/types";
import {
  resolveModerationFlag,
  deleteFlaggedContent,
  getModerationFlags,
} from "@/actions/moderation";
import Link from "next/link";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";

interface ModerationDashboardProps {
  initialFlags: ModerationFlagRecord[];
  initialStats: ModerationStats;
}

export function ModerationDashboard({
  initialFlags,
  initialStats,
}: ModerationDashboardProps) {
  const [flags, setFlags] = useState<ModerationFlagRecord[]>(initialFlags);
  const [stats, setStats] = useState<ModerationStats>(initialStats);
  const [statusFilter, setStatusFilter] = useState<ModerationStatus | "all">("pending");
  const [severityFilter, setSeverityFilter] = useState<ModerationSeverity | "all">("all");
  const [contentTypeFilter, setContentTypeFilter] = useState<ModerationContentType | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPending, startTransition] = useTransition();
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [selectedFlagForDetails, setSelectedFlagForDetails] = useState<ModerationFlagRecord | null>(null);

  // In-app confirmation & feedback states (no browser-native confirm/alert)
  const [flagToDelete, setFlagToDelete] = useState<ModerationFlagRecord | null>(null);
  const [isDeletingContent, setIsDeletingContent] = useState(false);
  const [deleteDialogError, setDeleteDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; variant: "error" | "success" | "warning" } | null>(null);

  // Reload filtered flags
  const fetchFilteredFlags = (
    status = statusFilter,
    severity = severityFilter,
    contentType = contentTypeFilter
  ) => {
    startTransition(async () => {
      try {
        const res = await getModerationFlags({
          status,
          severity,
          contentType,
          limit: 50,
        });
        setFlags(res.flags);
      } catch (err) {
        console.error("Failed to load flags:", err);
      }
    });
  };

  const handleStatusChange = (st: ModerationStatus | "all") => {
    setStatusFilter(st);
    fetchFilteredFlags(st, severityFilter, contentTypeFilter);
  };

  const handleSeverityChange = (sev: ModerationSeverity | "all") => {
    setSeverityFilter(sev);
    fetchFilteredFlags(statusFilter, sev, contentTypeFilter);
  };

  const handleContentTypeChange = (ct: ModerationContentType | "all") => {
    setContentTypeFilter(ct);
    fetchFilteredFlags(statusFilter, severityFilter, ct);
  };

  const handleDismiss = async (flagId: string) => {
    setActionLoadingId(flagId);
    setFeedback(null);
    try {
      await resolveModerationFlag({
        flagId,
        status: "dismissed",
        actionTaken: "dismissed_false_positive",
      });
      setFlags((prev) =>
        prev.map((f) => (f.id === flagId ? { ...f, status: "dismissed", action_taken: "dismissed_false_positive" } : f))
      );
      setStats((prev) => ({
        ...prev,
        pending: Math.max(0, prev.pending - 1),
        dismissed: prev.dismissed + 1,
      }));
      setFeedback({ message: "Flag dismissed as false positive.", variant: "success" });
    } catch (err) {
      setFeedback({ message: "Failed to dismiss flag. Please try again.", variant: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkReviewed = async (flagId: string) => {
    setActionLoadingId(flagId);
    setFeedback(null);
    try {
      await resolveModerationFlag({
        flagId,
        status: "reviewed",
        actionTaken: "approved_by_admin",
      });
      setFlags((prev) =>
        prev.map((f) => (f.id === flagId ? { ...f, status: "reviewed", action_taken: "approved_by_admin" } : f))
      );
      setStats((prev) => ({
        ...prev,
        pending: Math.max(0, prev.pending - 1),
        reviewed: prev.reviewed + 1,
      }));
      setFeedback({ message: "Content marked as reviewed and retained.", variant: "success" });
    } catch (err) {
      setFeedback({ message: "Failed to mark as reviewed. Please try again.", variant: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenDeleteModal = (flag: ModerationFlagRecord) => {
    setDeleteDialogError(null);
    setFlagToDelete(flag);
  };

  const handleConfirmDelete = async () => {
    if (!flagToDelete) return;
    setIsDeletingContent(true);
    setDeleteDialogError(null);
    try {
      await deleteFlaggedContent({
        flagId: flagToDelete.id,
        contentType: flagToDelete.content_type,
        contentId: flagToDelete.content_id,
      });
      setFlags((prev) =>
        prev.map((f) =>
          f.id === flagToDelete.id
            ? {
                ...f,
                status: "actioned",
                action_taken: "content_deleted",
                content_exists: false,
                content_preview: `[Deleted: ${flagToDelete.content_preview?.substring(0, 40) || flagToDelete.content_type}...]`,
              }
            : f
        )
      );
      setStats((prev) => ({
        ...prev,
        pending: Math.max(0, prev.pending - 1),
        actioned: prev.actioned + 1,
      }));
      setFeedback({ message: `Successfully deleted flagged ${flagToDelete.content_type}.`, variant: "success" });
      setFlagToDelete(null);
    } catch (err: any) {
      setDeleteDialogError(err?.message || "Failed to delete content. Please try again.");
    } finally {
      setIsDeletingContent(false);
    }
  };

  const getSeverityBadge = (severity: ModerationSeverity) => {
    switch (severity) {
      case "critical":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-600 border border-red-500/20 dark:bg-red-500/20 dark:text-red-400">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            Critical
          </span>
        );
      case "high":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-600 border border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            High Risk
          </span>
        );
      case "medium":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 border border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Medium
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            Low
          </span>
        );
    }
  };

  const getContentTypeIcon = (type: ModerationContentType) => {
    switch (type) {
      case "post":
        return <FileText className="h-4 w-4 text-indigo-500" />;
      case "comment":
        return <MessageSquare className="h-4 w-4 text-emerald-500" />;
      case "announcement":
        return <Megaphone className="h-4 w-4 text-amber-500" />;
    }
  };

  // Client-side text search filter
  const displayedFlags = flags.filter((f) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      f.author?.name?.toLowerCase().includes(query) ||
      f.content_preview?.toLowerCase().includes(query) ||
      f.categories.some((c) => c.toLowerCase().includes(query)) ||
      f.flag_type.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {feedback && (
        <FeedbackMessage
          message={feedback.message}
          variant={feedback.variant}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 1. Header & Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-transparent p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Pending Review
              </p>
              <h3 className="mt-1 text-3xl font-extrabold text-foreground">{stats.pending}</h3>
            </div>
            <div className="rounded-xl bg-amber-500/10 p-3 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Items requiring human moderator attention</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/5 to-transparent p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                Critical / High Risk
              </p>
              <h3 className="mt-1 text-3xl font-extrabold text-foreground">
                {stats.criticalCount + stats.highCount}
              </h3>
            </div>
            <div className="rounded-xl bg-red-500/10 p-3 text-red-600 dark:bg-red-500/20 dark:text-red-400">
              <AlertOctagon className="h-6 w-6" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Credentials, PII, hate speech or violence</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Actioned / Removed
              </p>
              <h3 className="mt-1 text-3xl font-extrabold text-foreground">{stats.actioned}</h3>
            </div>
            <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Offending content deleted by admins</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Flagged
              </p>
              <h3 className="mt-1 text-3xl font-extrabold text-foreground">{stats.total}</h3>
            </div>
            <div className="rounded-xl bg-secondary p-3 text-foreground">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Scanned by OpenAI & Heuristic Safety Engine</p>
        </div>
      </div>

      {/* 2. Controls & Filters */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(["pending", "all", "reviewed", "dismissed", "actioned"] as const).map((st) => (
            <button
              key={st}
              onClick={() => handleStatusChange(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-all ${
                statusFilter === st
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {st === "all" ? "All Items" : st}
            </button>
          ))}
        </div>

        {/* Search & Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search bar */}
          <div className="relative min-w-[200px] flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search content or author..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-border bg-background py-1.5 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {/* Severity Filter */}
          <select
            value={severityFilter}
            onChange={(e) => handleSeverityChange(e.target.value as any)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High Risk</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {/* Content Type Filter */}
          <select
            value={contentTypeFilter}
            onChange={(e) => handleContentTypeChange(e.target.value as any)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Content</option>
            <option value="post">Posts</option>
            <option value="comment">Comments</option>
            <option value="announcement">Announcements</option>
          </select>

          {/* Refresh Button */}
          <button
            onClick={() => fetchFilteredFlags()}
            disabled={isPending}
            className="rounded-xl border border-border bg-secondary p-2 text-muted-foreground transition hover:bg-secondary/80 hover:text-foreground disabled:opacity-50"
            title="Refresh list"
          >
            <RefreshCw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3. Flagged Items List */}
      {displayedFlags.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
          <div className="rounded-full bg-emerald-500/10 p-4 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
            <ShieldCheck className="h-10 w-10" />
          </div>
          <h4 className="mt-4 text-base font-semibold text-foreground">No flagged items found</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            {statusFilter === "pending"
              ? "All recent user contributions are clean and safe."
              : "No moderation flags match your current filter criteria."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedFlags.map((flag) => {
            const isLoading = actionLoadingId === flag.id;
            return (
              <div
                key={flag.id}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
                  <div className="flex items-center gap-3">
                    {/* Author Avatar */}
                    {flag.author?.image ? (
                      <img
                        src={flag.author.image}
                        alt={flag.author.name || "User"}
                        className="h-9 w-9 rounded-full object-cover ring-2 ring-border"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-muted-foreground ring-2 ring-border">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground">
                          {flag.author?.name || "Unknown Author"}
                        </span>
                        <span className="text-xs text-muted-foreground">({flag.author?.email || "No email"})</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{flag.author?.jobTitle || "Employee"}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(flag.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Badges & Status */}
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground capitalize">
                      {getContentTypeIcon(flag.content_type)}
                      {flag.content_type}
                    </span>
                    {getSeverityBadge(flag.severity)}
                    <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                      {(flag.confidence * 100).toFixed(0)}% AI Conf.
                    </span>
                  </div>
                </div>

                {/* Body Row: AI Explanation & Categories */}
                <div className="mt-3.5 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold uppercase text-muted-foreground">Detected:</span>
                    {flag.categories.map((cat, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-secondary/80 px-2 py-0.5 text-xs font-medium text-foreground"
                      >
                        {cat.replace(/^openai_|^semantic_/, "").replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>

                  {/* AI Explanation Banner */}
                  {flag.details?.explanation && (
                    <div className="rounded-xl bg-amber-500/5 p-2.5 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 border border-amber-500/15">
                      <p className="font-semibold flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        AI Analysis Reason:
                      </p>
                      <p className="mt-0.5 text-muted-foreground dark:text-amber-200/80">
                        {flag.details.explanation}
                      </p>
                    </div>
                  )}

                  {/* Content Preview Box */}
                  <div className="relative mt-2 rounded-xl border border-border bg-secondary/30 p-3.5">
                    {flag.content_title && (
                      <h5 className="mb-1 text-xs font-bold text-foreground">
                        Title: {flag.content_title}
                      </h5>
                    )}
                    <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap font-mono">
                      {flag.content_preview || "[No content text available]"}
                    </p>
                  </div>
                </div>

                {/* Footer Toolbar: Action Buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      Status:{" "}
                      <span className="font-semibold uppercase text-foreground">
                        {flag.status}
                      </span>
                    </span>
                    {flag.action_taken && flag.action_taken !== "none" && (
                      <span className="text-xs text-muted-foreground">
                        ({flag.action_taken.replace(/_/g, " ")})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* View Original in Context */}
                    {flag.content_exists && flag.content_type === "post" && (
                      <Link
                        href={`/post/${flag.content_id}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary/80"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Post
                      </Link>
                    )}

                    {/* Dismiss Button */}
                    {flag.status === "pending" && (
                      <button
                        onClick={() => handleDismiss(flag.id)}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        Dismiss (False Positive)
                      </button>
                    )}

                    {/* Mark Reviewed Button */}
                    {flag.status === "pending" && (
                      <button
                        onClick={() => handleMarkReviewed(flag.id)}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Reviewed (Keep)
                      </button>
                    )}

                    {/* Delete Content Button */}
                    {flag.content_exists && (
                      <button
                        onClick={() => handleOpenDeleteModal(flag)}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Content
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      <ConfirmationDialog
        open={!!flagToDelete}
        title={`Delete Flagged ${flagToDelete?.content_type ? flagToDelete.content_type.charAt(0).toUpperCase() + flagToDelete.content_type.slice(1) : "Content"}`}
        message={`Are you sure you want to permanently delete this ${flagToDelete?.content_type || "item"}? This action cannot be undone and will remove it from the platform.`}
        confirmLabel="Delete Content"
        cancelLabel="Cancel"
        isLoading={isDeletingContent}
        error={deleteDialogError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeletingContent) {
            setFlagToDelete(null);
            setDeleteDialogError(null);
          }
        }}
      />
    </div>
  );
}
