"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    Bell,
    ThumbsUp,
    MessageCircle,
    FileText,
    Wrench,
    Sparkles,
    CheckCheck,
    ArrowLeft,
    Trash2
} from "lucide-react";
import { notificationService, Notification } from "@/services/NotificationService";
import { supabaseClient } from "@/lib/supabase-client";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";

const PAGE_SIZE = 10;

export default function NotificationsPage() {
    const { currentUser, status } = useAuth();
    const router = useRouter();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [filter, setFilter] = useState<"all" | "unread" | "interactions" | "system">("all");
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [isDeletingSelected, setIsDeletingSelected] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const offsetRef = useRef(0);

    const mergeNotifications = useCallback((existing: Notification[], incoming: Notification[]) => {
        const map = new Map<string, Notification>();
        existing.forEach((n) => map.set(n.id, n));
        incoming.forEach((n) => {
            if (!map.has(n.id)) {
                map.set(n.id, n);
            }
        });
        return [...map.values()].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, []);

    const loadNotificationsPage = useCallback(async (reset = false) => {
        if (!currentUser?.id) return;

        const nextOffset = reset ? 0 : offsetRef.current;
        setIsLoadingMore(true);

        try {
            const { notifications: items, hasMore: more } = await notificationService.getNotificationsPage(nextOffset, PAGE_SIZE);
            setNotifications((prev) => {
                const merged = reset ? items : mergeNotifications(prev, items);
                return merged;
            });
            setHasMore(more);
            offsetRef.current = reset ? items.length : nextOffset + items.length;
        } catch (err) {
            console.error("Failed to load notifications:", err);
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, [currentUser?.id, mergeNotifications]);

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/login");
        }
    }, [status, router]);

    useEffect(() => {
        if (status === "authenticated") {
            void loadNotificationsPage(true);
        }
    }, [status, loadNotificationsPage]);

    useEffect(() => {
        if (!currentUser?.id) return;

        const handleIncomingNotification = (raw: any) => {
            if (!raw || !raw.id || raw.type === "chat") return;

            let displayContent = raw.content;
            let postId: string | undefined;
            let link: string | undefined;
            let actorName: string | undefined;
            let actorAvatar: string | undefined;
            let conversationId: string | undefined;
            let senderId: string | undefined;
            let messageId: string | undefined;

            if (typeof raw.content === "string" && raw.content.trim().startsWith("{")) {
                try {
                    const parsed = JSON.parse(raw.content);
                    displayContent = parsed.preview || parsed.message || parsed.text || raw.content;
                    postId = parsed.postId;
                    link = parsed.link || (parsed.postId ? `/post/${parsed.postId}` : undefined);
                    actorName = parsed.actorName;
                    actorAvatar = parsed.actorAvatar;
                    conversationId = parsed.conversationId;
                    senderId = parsed.senderId;
                    messageId = parsed.messageId;
                    if (!link && conversationId) {
                        link = `/messages?conversation=${conversationId}`;
                    }
                } catch {
                    displayContent = raw.content;
                }
            }

            if (!link && postId) {
                link = `/post/${postId}`;
            }

            const formatted: Notification = {
                id: raw.id,
                type: raw.type,
                content: displayContent,
                postId,
                link,
                actorName,
                actorAvatar,
                conversationId,
                senderId,
                messageId,
                timestamp: new Date(raw.createdAt || Date.now()).toISOString(),
                read: raw.read || false,
            };

            setNotifications((prev) => mergeNotifications(prev, [formatted]));
        };

        const channel = supabaseClient
            .channel(`notifications-page-${currentUser.id}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "Notification",
                    filter: `userId=eq.${currentUser.id}`
                },
                (payload) => handleIncomingNotification(payload.new)
            )
            .on(
                "broadcast",
                { event: "new-notification" },
                (payload) => handleIncomingNotification(payload.payload)
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "Notification",
                    filter: `userId=eq.${currentUser.id}`
                },
                (payload) => {
                    const updated = payload.new;
                    if (updated?.id) {
                        setNotifications((prev) =>
                            prev.map((n) => (n.id === updated.id ? { ...n, read: updated.read } : n))
                        );
                    }
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [currentUser?.id, mergeNotifications]);

    const handleMarkAllRead = async () => {
        await notificationService.markAllAsRead();
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    };

    const handleNotificationClick = async (notification: Notification) => {
        if (!notification.read) {
            await notificationService.markAsRead(notification.id);
            setNotifications((prev) =>
                prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
            );
        }
    };

    const handleDeleteSelected = async () => {
        if (selectedIds.length === 0) return;

        setIsDeletingSelected(true);

        try {
            await notificationService.deleteSelected(selectedIds);
            setNotifications((prev) => prev.filter((n) => !selectedIds.includes(n.id)));
            setSelectedIds([]);
        } catch (err) {
            console.error("Failed to delete selected notifications:", err);
            setFeedback("Failed to delete selected notifications.");
        } finally {
            setIsDeletingSelected(false);
            setIsDeleteDialogOpen(false);
        }
    };

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case "like":
                return <ThumbsUp className="h-5 w-5 text-rose-500 fill-rose-500/20" />;
            case "comment":
                return <MessageCircle className="h-5 w-5 text-blue-500" />;
            case "chat":
                return <MessageCircle className="h-5 w-5 text-cyan-500" />;
            case "post":
                return <FileText className="h-5 w-5 text-emerald-500" />;
            case "tool":
                return <Wrench className="h-5 w-5 text-purple-500" />;
            case "prompt":
                return <Sparkles className="h-5 w-5 text-amber-500" />;
            default:
                return <Bell className="h-5 w-5 text-primary" />;
        }
    };

    const getNotificationBg = (type: string) => {
        switch (type) {
            case "like":
                return "bg-rose-500/10";
            case "comment":
                return "bg-blue-500/10";
            case "chat":
                return "bg-cyan-500/10";
            case "post":
                return "bg-emerald-500/10";
            case "tool":
                return "bg-purple-500/10";
            case "prompt":
                return "bg-amber-500/10";
            default:
                return "bg-primary/10";
        }
    };

    const getDestinationHref = (notification: Notification) => {
        if (notification.link) return notification.link;
        if (notification.postId) return `/post/${notification.postId}`;
        if (notification.conversationId) return `/messages?conversation=${notification.conversationId}`;
        switch (notification.type) {
            case "like":
            case "comment":
            case "post":
                return notification.postId ? `/post/${notification.postId}` : "/";
            case "tool":
                return "/ai-tools";
            case "prompt":
                return "/prompts";
            default:
                return "/";
        }
    };

    const filteredNotifications = notifications.filter((n) => {
        if (n.type === "chat") return false;
        if (filter === "unread") return !n.read;
        if (filter === "interactions") return n.type === "like" || n.type === "comment";
        if (filter === "system") return n.type === "tool" || n.type === "prompt" || n.type === "post";
        return true;
    });

    const unreadCount = notifications.filter((n) => !n.read).length;
    const allVisibleSelected = filteredNotifications.length > 0 && filteredNotifications.every((n) => selectedIds.includes(n.id));

    const toggleNotificationSelection = (notificationId: string) => {
        setSelectedIds((prev) =>
            prev.includes(notificationId)
                ? prev.filter((id) => id !== notificationId)
                : [...prev, notificationId]
        );
    };

    const toggleSelectAll = () => {
        if (allVisibleSelected) {
            setSelectedIds((prev) => prev.filter((id) => !filteredNotifications.some((n) => n.id === id)));
            return;
        }

        const next = Array.from(new Set([...selectedIds, ...filteredNotifications.map((n) => n.id)]));
        setSelectedIds(next);
    };

    if (status === "loading" || isLoading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
            {feedback && <div className="mb-4"><FeedbackMessage message={feedback} onDismiss={() => setFeedback(null)} /></div>}
            {/* Header */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/"
                        className="rounded-xl p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                        title="Back to feed"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                            Notifications
                            {unreadCount > 0 && (
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/20">
                                    {unreadCount} unread
                                </span>
                            )}
                        </h1>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Stay up to date with interactions on your posts and system updates
                        </p>
                    </div>
                </div>

                {unreadCount > 0 && (
                    <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors shadow-sm self-start sm:self-auto"
                    >
                        <CheckCheck className="h-4 w-4 text-primary" />
                        Mark all as read
                    </button>
                )}
            </div>

            {selectedIds.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleSelectAll}
                            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                        >
                            {allVisibleSelected ? "Deselect all" : "Select all"}
                        </button>
                        <span className="text-xs text-muted-foreground">
                            {selectedIds.length} selected
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsDeleteDialogOpen(true)}
                        disabled={isDeletingSelected}
                        className="inline-flex items-center gap-2 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600 transition-colors disabled:opacity-50"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        {isDeletingSelected ? "Deleting..." : "Delete selected"}
                    </button>
                </div>
            )}

            {/* Filter Tabs */}
            <div className="mb-6 flex items-center gap-2 border-b border-border pb-3 overflow-x-auto">
                <button
                    onClick={() => setFilter("all")}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        filter === "all"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                >
                    All ({notifications.length})
                </button>
                <button
                    onClick={() => setFilter("unread")}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        filter === "unread"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                >
                    Unread ({unreadCount})
                </button>
                <button
                    onClick={() => setFilter("interactions")}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        filter === "interactions"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                >
                    Likes & Comments
                </button>
                <button
                    onClick={() => setFilter("system")}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        filter === "system"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                >
                    Updates & Tools
                </button>
            </div>

            {/* Notifications List */}
            {filteredNotifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-dashed border-border bg-card/50 text-center">
                    <div className="rounded-full bg-secondary p-4 mb-3">
                        <Bell className="h-8 w-8 text-muted-foreground opacity-50" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">No notifications found</h3>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        {filter === "unread"
                            ? "You are all caught up! There are no unread notifications."
                            : "When you receive likes, comments, or updates, they will appear here."}
                    </p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {filteredNotifications.map((notification) => {
                        const href = getDestinationHref(notification);
                        const isSelected = selectedIds.includes(notification.id);
                        return (
                            <div key={notification.id} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                                <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleNotificationSelection(notification.id)}
                                    onClick={(event) => event.stopPropagation()}
                                    className={`${
                                        isSelected
                                            ? "opacity-100 pointer-events-auto"
                                            : "opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto"
                                    } transition-opacity mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary shrink-0`}
                                    aria-label={`Select notification ${notification.id}`}
                                />

                                <div className="flex-1 min-w-0">
                                    <Link
                                        href={href}
                                        onClick={() => handleNotificationClick(notification)}
                                        className={`flex items-start gap-4 rounded-2xl transition-all hover:shadow-md hover:border-primary/40 ${
                                            !notification.read
                                                ? "border-primary/30 bg-primary/[0.03]"
                                                : "border-border bg-card"
                                        }`}
                                    >
                                        <div
                                            className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${getNotificationBg(
                                                notification.type
                                            )}`}
                                        >
                                            {getNotificationIcon(notification.type)}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                    {notification.type}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-muted-foreground">
                                                        {new Date(notification.timestamp).toLocaleString()}
                                                    </span>
                                                    {!notification.read && (
                                                        <span className="h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-primary/20" />
                                                    )}
                                                </div>
                                            </div>
                                            <p className="text-sm font-medium text-foreground leading-relaxed">
                                                {notification.content}
                                            </p>
                                        </div>
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {hasMore && (
                <div className="mt-6 flex justify-center">
                    <button
                        type="button"
                        onClick={() => void loadNotificationsPage(false)}
                        disabled={isLoadingMore}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary transition-colors disabled:opacity-50"
                    >
                        {isLoadingMore ? "Chargement..." : "Charger plus"}
                    </button>
                </div>
            )}

            <ConfirmationDialog
                open={isDeleteDialogOpen}
                title="Delete selected notifications?"
                message={`Delete ${selectedIds.length} selected notification${selectedIds.length > 1 ? "s" : ""}? This action cannot be undone.`}
                confirmLabel="Delete notifications"
                onCancel={() => setIsDeleteDialogOpen(false)}
                onConfirm={handleDeleteSelected}
            />
        </div>
    );
}
