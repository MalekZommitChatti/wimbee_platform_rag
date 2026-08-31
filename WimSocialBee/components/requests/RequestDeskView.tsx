"use client";

import React, { useState, useTransition } from "react";
import {
  Send,
  User,
  EyeOff,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Layers,
  Shield,
  MessageSquare,
  FileText,
  AlertTriangle,
  Lightbulb,
  Tag,
  ChevronDown,
  ChevronUp,
  Edit2,
  Trash2,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import {
  UserRequest,
  RequestType,
  RequestPriority,
} from "@/types/types";
import {
  createRequest,
  updateUserRequest,
  deleteUserRequest,
} from "@/actions/request";
import Link from "next/link";
import { ConfirmationDialog } from "@/components/ui/Feedback";

interface RequestDeskViewProps {
  initialUserRequests: UserRequest[];
  isAdminOrTopManagement: boolean;
  currentUser: {
    name?: string;
    email?: string;
    image?: string;
    jobTitle?: string;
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

const PRIORITIES: { priority: RequestPriority; label: string; badgeColor: string }[] = [
  { priority: "low", label: "Low", badgeColor: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  { priority: "medium", label: "Medium", badgeColor: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20" },
  { priority: "high", label: "High", badgeColor: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
  { priority: "urgent", label: "Urgent", badgeColor: "bg-red-500/10 text-red-600 border-red-500/20" },
];

export default function RequestDeskView({
  initialUserRequests,
  isAdminOrTopManagement,
  currentUser,
}: RequestDeskViewProps) {
  const [activeTab, setActiveTab] = useState<"submit" | "history">("submit");
  const [requests, setRequests] = useState<UserRequest[]>(initialUserRequests);
  const [isPending, startTransition] = useTransition();

  // Form State
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [requestType, setRequestType] = useState<RequestType>("technical");
  const [priority, setPriority] = useState<RequestPriority>("medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  // Feedback & Modal state
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [editingRequest, setEditingRequest] = useState<UserRequest | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      setFeedback({ type: "error", message: "Please provide both a subject and description." });
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      try {
        if (editingRequest) {
          const updated = await updateUserRequest(editingRequest.id, {
            subject,
            description,
            request_type: requestType,
            priority,
          });
          setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          setFeedback({ type: "success", message: "Your request has been successfully updated!" });
          setEditingRequest(null);
          setActiveTab("history");
        } else {
          const created = await createRequest({
            subject,
            description,
            request_type: requestType,
            priority,
            is_anonymous: isAnonymous,
          });

          if (!isAnonymous) {
            setRequests((prev) => [created, ...prev]);
          }

          setFeedback({
            type: "success",
            message: isAnonymous
              ? "Your anonymous request has been securely submitted! (Anonymous requests do not appear in personal history)."
              : "Your request has been submitted successfully to management.",
          });

          // Reset Form
          setSubject("");
          setDescription("");
          setRequestType("technical");
          setPriority("medium");
          setIsAnonymous(false);

          if (!isAnonymous) {
            setActiveTab("history");
          }
        }
      } catch (err: any) {
        setFeedback({
          type: "error",
          message: err.message || "Failed to submit request. Please try again.",
        });
      }
    });
  };

  const handleEditClick = (req: UserRequest) => {
    setEditingRequest(req);
    setSubject(req.subject);
    setDescription(req.description);
    setRequestType(req.request_type);
    setPriority(req.priority);
    setIsAnonymous(false);
    setActiveTab("submit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [requestToDelete, setRequestToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteClick = (requestId: string) => {
    setRequestToDelete(requestId);
  };

  const handleConfirmDelete = async () => {
    if (!requestToDelete) return;
    setIsDeleting(true);
    try {
      await deleteUserRequest(requestToDelete);
      setRequests((prev) => prev.filter((r) => r.id !== requestToDelete));
      setFeedback({ type: "success", message: "Request cancelled successfully." });
      setRequestToDelete(null);
    } catch (err: any) {
      setFeedback({ type: "error", message: err.message || "Failed to delete request." });
    } finally {
      setIsDeleting(false);
    }
  };

  const cancelEdit = () => {
    setEditingRequest(null);
    setSubject("");
    setDescription("");
    setRequestType("technical");
    setPriority("medium");
    setIsAnonymous(false);
  };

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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* 1. Header with Admin Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                Request Desk
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Submit requests, suggestions, technical issues, or anonymous feedback directly to management.
              </p>
            </div>
          </div>
        </div>

        {isAdminOrTopManagement && (
          <Link
            href="/admin/requests"
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90 active:scale-95"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Admin Management Console</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-70" />
          </Link>
        )}
      </div>

      {/* 2. Feedback Alert */}
      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-2xl p-4 border text-xs sm:text-sm ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
              : "bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
          )}
          <div className="flex-1 font-medium">{feedback.message}</div>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs font-bold opacity-60 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3. Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-1">
        <button
          onClick={() => {
            setActiveTab("submit");
            if (!editingRequest) setFeedback(null);
          }}
          className={`relative px-4 py-2 text-sm font-bold transition-all ${
            activeTab === "submit"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {editingRequest ? "Editing Request" : "Submit a Request"}
        </button>
        <button
          onClick={() => {
            setActiveTab("history");
            setFeedback(null);
          }}
          className={`relative flex items-center gap-2 px-4 py-2 text-sm font-bold transition-all ${
            activeTab === "history"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>My Requests History</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground">
            {requests.length}
          </span>
        </button>
      </div>

      {/* 4. Tab Content: SUBMIT FORM */}
      {activeTab === "submit" && (
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
          {editingRequest && (
            <div className="mb-6 flex items-center justify-between rounded-2xl bg-amber-500/10 p-4 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
              <span className="font-semibold">Editing pending request: "{editingRequest.subject}"</span>
              <button
                onClick={cancelEdit}
                className="underline font-bold hover:text-foreground ml-2"
              >
                Cancel Edit
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Identity Mode: Myself vs Anonymously */}
            {!editingRequest && (
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Submission Identity
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Submit as Myself */}
                  <label
                    onClick={() => setIsAnonymous(false)}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-all ${
                      !isAnonymous
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                        : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="identityMode"
                      checked={!isAnonymous}
                      onChange={() => setIsAnonymous(false)}
                      className="sr-only"
                    />
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <User className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">
                        Submit as Myself
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {currentUser.name || "Identified"} &bull; Track status in your history
                      </div>
                    </div>
                  </label>

                  {/* Submit Anonymously */}
                  <label
                    onClick={() => setIsAnonymous(true)}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 transition-all ${
                      isAnonymous
                        ? "border-amber-500 bg-amber-500/5 ring-2 ring-amber-500/20 shadow-sm"
                        : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="identityMode"
                      checked={isAnonymous}
                      onChange={() => setIsAnonymous(true)}
                      className="sr-only"
                    />
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <EyeOff className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">
                        Submit Anonymously
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Your identity will remain completely hidden
                      </div>
                    </div>
                  </label>
                </div>

                {isAnonymous && (
                  <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-300 border border-amber-500/20 mt-2">
                    <Shield className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      <strong>Privacy Guarantee:</strong> No user identification will be recorded with this request. Admins will only see <em>"Anonymous Requester"</em>. Note that anonymous requests will not appear in your personal history list.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Request Type Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Request Category
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {REQUEST_TYPES.map((t) => {
                  const isSelected = requestType === t.type;
                  const Icon = t.icon;
                  return (
                    <button
                      type="button"
                      key={t.type}
                      onClick={() => setRequestType(t.type)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10 text-primary shadow-xs ring-2 ring-primary/20"
                          : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="text-xs font-semibold">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Priority Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Priority Level
              </label>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => (
                  <button
                    type="button"
                    key={p.priority}
                    onClick={() => setPriority(p.priority)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition-all ${
                      priority === p.priority
                        ? `${p.badgeColor} ring-2 ring-primary/20 shadow-xs`
                        : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Subject / Summary <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request or issue..."
                required
                className="w-full rounded-2xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            {/* Detailed Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Detailed Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                placeholder="Please describe the issue, suggestion, or feedback with as much detail as necessary..."
                required
                className="w-full resize-y rounded-2xl border border-border bg-background p-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            {/* Submit Button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              {editingRequest && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="rounded-2xl border border-border bg-secondary px-5 py-2.5 text-xs font-bold text-foreground transition hover:bg-secondary/80"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90 active:scale-95 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{isPending ? "Submitting..." : editingRequest ? "Save Changes" : "Submit Request"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. Tab Content: USER REQUEST HISTORY */}
      {activeTab === "history" && (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/40 p-12 text-center">
              <div className="rounded-2xl bg-secondary p-4 text-muted-foreground">
                <FileText className="h-8 w-8" />
              </div>
              <h3 className="mt-3 text-base font-bold text-foreground">No Identified Requests Yet</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                You haven't submitted any non-anonymous requests. When you submit requests as yourself, they will appear here along with live status updates and admin responses.
              </p>
              <button
                onClick={() => setActiveTab("submit")}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-90"
              >
                Submit a Request Now
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {requests.map((req) => {
                const isExpanded = expandedRequestId === req.id;
                const typeObj = REQUEST_TYPES.find((t) => t.type === req.request_type) || REQUEST_TYPES[0];
                const priorityObj = PRIORITIES.find((p) => p.priority === req.priority) || PRIORITIES[1];

                return (
                  <div
                    key={req.id}
                    className="group overflow-hidden rounded-3xl border border-border bg-card shadow-xs transition-all hover:border-primary/40 hover:shadow-sm"
                  >
                    {/* Header bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 px-5 py-3.5 bg-secondary/20">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-bold border ${typeObj.color}`}>
                          <typeObj.icon className="h-3.5 w-3.5" />
                          {typeObj.label}
                        </span>
                        <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold border ${priorityObj.badgeColor}`}>
                          {priorityObj.label} Priority
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {getStatusBadge(req.status)}
                        <span className="text-xs text-muted-foreground">
                          {new Date(req.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Content area */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <h4 className="text-base font-bold text-foreground">{req.subject}</h4>
                        {req.status === "pending" && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleEditClick(req)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                              title="Edit request"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClick(req.id)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/20"
                              title="Delete request"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed whitespace-pre-line">
                        {req.description}
                      </p>

                      {/* Admin Response Section if present */}
                      {req.admin_response ? (
                        <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-primary">
                            <span className="flex items-center gap-1.5">
                              <ShieldCheck className="h-4 w-4" />
                              Official Management Response
                            </span>
                            {req.responded_at && (
                              <span className="text-[11px] text-muted-foreground font-normal">
                                {new Date(req.responded_at).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-line">
                            {req.admin_response}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-2 text-xs text-muted-foreground italic flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          <span>No official response provided yet. Management has been notified.</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {/* In-App Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={!!requestToDelete}
        title="Cancel and Delete Request"
        message="Are you sure you want to cancel and delete this request? This action cannot be undone."
        confirmLabel="Delete Request"
        cancelLabel="Keep Request"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setRequestToDelete(null);
        }}
      />
    </div>
  );
}
