"use client";

import React, { useState, useTransition } from "react";
import {
  Inbox,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  Filter,
  Search,
  RefreshCw,
  User,
  EyeOff,
  Shield,
  Layers,
  Lightbulb,
  MessageSquare,
  HelpCircle,
  Trash2,
  Send,
  Sparkles,
  ChevronDown,
  Building2,
  Tag,
  ShieldAlert,
} from "lucide-react";
import {
  UserRequest,
  RequestType,
  RequestPriority,
  RequestStatus,
} from "@/types/types";
import {
  getAllRequestsAdmin,
  adminUpdateRequestStatus,
  adminUpdateRequestPriority,
  adminRespondToRequest,
  adminDeleteRequest,
} from "@/actions/request";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";

interface AdminRequestsViewProps {
  initialRequests: UserRequest[];
  initialStats: {
    total: number;
    pending: number;
    in_progress: number;
    resolved: number;
    rejected: number;
    anonymous: number;
  };
}

const REQUEST_TYPES: { type: RequestType; label: string; icon: any; color: string }[] = [
  { type: "technical", label: "Technical Issue", icon: Layers, color: "text-blue-500 bg-blue-500/10 border-blue-500/20" },
  { type: "report", label: "Incident Report", icon: AlertTriangle, color: "text-red-500 bg-red-500/10 border-red-500/20" },
  { type: "suggestion", label: "Suggestion", icon: Lightbulb, color: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
  { type: "feedback", label: "General Feedback", icon: MessageSquare, color: "text-purple-500 bg-purple-500/10 border-purple-500/20" },
  { type: "security", label: "Security & Access", icon: Shield, color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20" },
  { type: "other", label: "Other Inquiry", icon: HelpCircle, color: "text-slate-500 bg-slate-500/10 border-slate-500/20" },
];

export default function AdminRequestsView({
  initialRequests,
  initialStats,
}: AdminRequestsViewProps) {
  const [requests, setRequests] = useState<UserRequest[]>(initialRequests);
  const [stats, setStats] = useState(initialStats);
  const [isPending, startTransition] = useTransition();

  // Filters
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "all">("all");
  const [typeFilter, setTypeFilter] = useState<RequestType | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<RequestPriority | "all">("all");
  const [anonymousFilter, setAnonymousFilter] = useState<"all" | "identified" | "anonymous">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Interactive Response State (keyed by requestId)
  const [responseTexts, setResponseTexts] = useState<Record<string, string>>({});
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // In-app feedback and delete confirmation state
  const [feedback, setFeedback] = useState<{ message: string; variant: "success" | "error" | "warning" } | null>(null);
  const [requestToDelete, setRequestToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchFilteredRequests = (
    status = statusFilter,
    type = typeFilter,
    priority = priorityFilter,
    anon = anonymousFilter
  ) => {
    startTransition(async () => {
      try {
        const isAnonVal = anon === "all" ? "all" : anon === "anonymous";
        const res = await getAllRequestsAdmin({
          status,
          request_type: type,
          priority,
          is_anonymous: isAnonVal,
          limit: 100,
        });
        setRequests(res.requests);
      } catch (err) {
        console.error("Failed to load filtered requests:", err);
      }
    });
  };

  const handleStatusChange = async (requestId: string, newStatus: RequestStatus) => {
    setActionLoadingId(requestId);
    setFeedback(null);
    try {
      await adminUpdateRequestStatus(requestId, newStatus);
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: newStatus } : r))
      );
      setFeedback({ message: `Status updated to ${newStatus.replace("_", " ")}.`, variant: "success" });
    } catch (err) {
      setFeedback({ message: "Failed to update status. Please try again.", variant: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePriorityChange = async (requestId: string, newPriority: RequestPriority) => {
    setActionLoadingId(requestId);
    setFeedback(null);
    try {
      await adminUpdateRequestPriority(requestId, newPriority);
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, priority: newPriority } : r))
      );
      setFeedback({ message: `Priority updated to ${newPriority}.`, variant: "success" });
    } catch (err) {
      setFeedback({ message: "Failed to update priority. Please try again.", variant: "error" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSendResponse = async (requestId: string, autoResolve = false) => {
    const text = responseTexts[requestId]?.trim();
    if (!text) {
      setFeedback({ message: "Please write a response before submitting.", variant: "warning" });
      return;
    }

    setRespondingId(requestId);
    setFeedback(null);
    try {
      const newStatus = autoResolve ? "resolved" : "in_progress";
      await adminRespondToRequest(requestId, text, newStatus);

      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                admin_response: text,
                status: newStatus,
                responded_at: new Date().toISOString(),
              }
            : r
        )
      );
      setResponseTexts((prev) => ({ ...prev, [requestId]: "" }));
      setFeedback({ message: "Response sent successfully.", variant: "success" });
    } catch (err) {
      setFeedback({ message: "Failed to send response. Please try again.", variant: "error" });
    } finally {
      setRespondingId(null);
    }
  };

  const handleConfirmDeleteRequest = async () => {
    if (!requestToDelete) return;
    setIsDeleting(true);
    try {
      await adminDeleteRequest(requestToDelete);
      setRequests((prev) => prev.filter((r) => r.id !== requestToDelete));
      setStats((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      setFeedback({ message: "Request deleted successfully.", variant: "success" });
      setRequestToDelete(null);
    } catch (err) {
      setFeedback({ message: "Failed to delete request. Please try again.", variant: "error" });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter requests client-side for fast search
  const displayedRequests = requests.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchesSubject = r.subject.toLowerCase().includes(q);
    const matchesDesc = r.description.toLowerCase().includes(q);
    const matchesUser = r.user?.name?.toLowerCase().includes(q) || r.user?.email?.toLowerCase().includes(q);
    return matchesSubject || matchesDesc || matchesUser;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
            Pending Review
          </span>
        );
      case "in_progress":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            In Progress
          </span>
        );
      case "resolved":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="h-3 w-3" />
            Resolved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
            <AlertCircle className="h-3 w-3" />
            Declined
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-600 border border-slate-500/20">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* In-app Feedback Banner */}
      {feedback && (
        <FeedbackMessage
          message={feedback.message}
          variant={feedback.variant}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 1. Stat Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-transparent p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Pending
            </span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 text-2xl font-black text-foreground">{stats.pending}</p>
          <p className="text-[11px] text-muted-foreground">Awaiting review</p>
        </div>

        <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-transparent p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              In Progress
            </span>
            <Layers className="h-4 w-4 text-blue-500" />
          </div>
          <p className="mt-1 text-2xl font-black text-foreground">{stats.in_progress}</p>
          <p className="text-[11px] text-muted-foreground">Being addressed</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Resolved
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1 text-2xl font-black text-foreground">{stats.resolved}</p>
          <p className="text-[11px] text-muted-foreground">Completed requests</p>
        </div>

        <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-transparent p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              Anonymous
            </span>
            <EyeOff className="h-4 w-4 text-purple-500" />
          </div>
          <p className="mt-1 text-2xl font-black text-foreground">{stats.anonymous}</p>
          <p className="text-[11px] text-muted-foreground">Identity hidden</p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Total In Desk
            </span>
            <Inbox className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1 text-2xl font-black text-foreground">{stats.total}</p>
          <p className="text-[11px] text-muted-foreground">All time submissions</p>
        </div>
      </div>

      {/* 2. Filter & Search Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "pending", "in_progress", "resolved", "rejected"] as const).map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                fetchFilteredRequests(st, typeFilter, priorityFilter, anonymousFilter);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition-all ${
                statusFilter === st
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {st === "all" ? "All Status" : st.replace("_", " ")}
            </button>
          ))}
        </div>

        {/* Dropdowns & Search */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search input */}
          <div className="relative min-w-[180px] flex-1 sm:w-56">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search subject or user..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {/* Type dropdown */}
          <select
            value={typeFilter}
            onChange={(e) => {
              const val = e.target.value as any;
              setTypeFilter(val);
              fetchFilteredRequests(statusFilter, val, priorityFilter, anonymousFilter);
            }}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Types</option>
            {REQUEST_TYPES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.label}
              </option>
            ))}
          </select>

          {/* Priority dropdown */}
          <select
            value={priorityFilter}
            onChange={(e) => {
              const val = e.target.value as any;
              setPriorityFilter(val);
              fetchFilteredRequests(statusFilter, typeFilter, val, anonymousFilter);
            }}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          {/* Anonymity dropdown */}
          <select
            value={anonymousFilter}
            onChange={(e) => {
              const val = e.target.value as any;
              setAnonymousFilter(val);
              fetchFilteredRequests(statusFilter, typeFilter, priorityFilter, val);
            }}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Identities</option>
            <option value="identified">Identified Only</option>
            <option value="anonymous">Anonymous Only</option>
          </select>

          {/* Refresh */}
          <button
            onClick={() => fetchFilteredRequests()}
            disabled={isPending}
            className="rounded-xl border border-border bg-secondary p-2 text-muted-foreground transition hover:bg-secondary/80 hover:text-foreground disabled:opacity-50"
            title="Refresh requests"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3. Requests List */}
      {displayedRequests.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/40 py-16 text-center">
          <div className="rounded-2xl bg-secondary p-4 text-muted-foreground">
            <Inbox className="h-8 w-8" />
          </div>
          <h4 className="mt-3 text-base font-bold text-foreground">No requests found</h4>
          <p className="mt-1 text-xs text-muted-foreground">
            No user requests match the selected filters or search terms.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedRequests.map((req) => {
            const typeObj = REQUEST_TYPES.find((t) => t.type === req.request_type) || REQUEST_TYPES[0];
            const isResponding = respondingId === req.id;
            const currentResponseDraft = responseTexts[req.id] ?? (req.admin_response || "");

            return (
              <div
                key={req.id}
                className="group relative overflow-hidden rounded-3xl border border-border bg-card shadow-xs transition-all hover:border-primary/40 hover:shadow-sm"
              >
                {/* Header Row: Requester Info & Type */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 bg-secondary/15 px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    {/* Requester Avatar / Anonymous Icon */}
                    {req.is_anonymous ? (
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        <EyeOff className="h-5 w-5" />
                      </div>
                    ) : req.user?.image ? (
                      <img
                        src={req.user.image}
                        alt={req.user.name || "Requester"}
                        className="h-10 w-10 rounded-2xl object-cover ring-2 ring-border shadow-2xs"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
                        <User className="h-5 w-5" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        {req.is_anonymous ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-600 dark:text-amber-400">
                            <Shield className="h-3.5 w-3.5" />
                            Anonymous Requester
                          </span>
                        ) : (
                          <>
                            <span className="text-sm font-bold text-foreground">
                              {req.user?.name || "Unknown User"}
                            </span>
                            <span className="text-xs text-muted-foreground">({req.user?.email || "No email"})</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{req.is_anonymous ? "Protected Identity" : req.user?.jobTitle || "Employee"}</span>
                        <span>&bull;</span>
                        <span>{new Date(req.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Category & Status Badges */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold border ${typeObj.color}`}>
                      <typeObj.icon className="h-3.5 w-3.5" />
                      {typeObj.label}
                    </span>
                    {getStatusBadge(req.status)}
                  </div>
                </div>

                {/* Body Row: Subject & Description */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                      {req.subject}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed text-foreground/80 whitespace-pre-line bg-secondary/30 rounded-2xl p-4 border border-border/50 font-sans">
                      {req.description}
                    </p>
                  </div>

                  {/* Status & Priority Management Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/40">
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Change Status */}
                      <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        <span>Status:</span>
                        <select
                          value={req.status}
                          onChange={(e) => handleStatusChange(req.id, e.target.value as RequestStatus)}
                          disabled={actionLoadingId === req.id}
                          className="rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-bold text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                          <option value="rejected">Rejected / Declined</option>
                        </select>
                      </div>

                      {/* Change Priority */}
                      <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        <span>Priority:</span>
                        <select
                          value={req.priority}
                          onChange={(e) => handlePriorityChange(req.id, e.target.value as RequestPriority)}
                          disabled={actionLoadingId === req.id}
                          className="rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-bold text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </div>
                    </div>

                    <button
                      onClick={() => setRequestToDelete(req.id)}
                      disabled={actionLoadingId === req.id}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20 transition"
                      title="Permanently delete request"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>

                  {/* Admin Response Box */}
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {req.admin_response ? "Official Management Response" : "Provide Response"}
                      </span>
                      {req.responded_at && (
                        <span className="text-[11px] text-muted-foreground">
                          Last responded: {new Date(req.responded_at).toLocaleString()}
                        </span>
                      )}
                    </div>

                    <textarea
                      rows={3}
                      value={currentResponseDraft}
                      onChange={(e) =>
                        setResponseTexts((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Type your official administrative feedback or resolution details here..."
                      className="w-full resize-y rounded-xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        onClick={() => handleSendResponse(req.id, false)}
                        disabled={isResponding}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 py-1.5 text-xs font-bold text-foreground hover:bg-secondary/80 transition disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Save Response (Keep In Progress)</span>
                      </button>

                      <button
                        onClick={() => handleSendResponse(req.id, true)}
                        disabled={isResponding}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Send & Mark Resolved</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Delete Request Confirmation Dialog */}
      <ConfirmationDialog
        open={!!requestToDelete}
        title="Delete User Request"
        message="Are you sure you want to permanently delete this user request? This action cannot be undone."
        confirmLabel="Delete Request"
        cancelLabel="Cancel"
        isLoading={isDeleting}
        onConfirm={handleConfirmDeleteRequest}
        onCancel={() => {
          if (!isDeleting) setRequestToDelete(null);
        }}
      />
    </div>
  );
}
