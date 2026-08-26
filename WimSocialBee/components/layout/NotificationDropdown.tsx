"use client";

import { Bell, ThumbsUp, MessageCircle, FileText, Wrench, Sparkles } from "lucide-react";
import { Notification } from "@/services/NotificationService";
import Link from "next/link";

interface NotificationDropdownProps {
    notifications: Notification[];
    onMarkAllRead: () => void;
    onMarkRead: (id: string) => void;
    onClose?: () => void;
}

export function NotificationDropdown({ notifications: initialNotifications, onMarkAllRead, onMarkRead, onClose }: NotificationDropdownProps) {
    const handleNotificationClick = (id: string) => {
        onMarkRead(id);
        onClose?.();
    };

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case "like":
                return <ThumbsUp className="h-4 w-4 text-rose-500 fill-rose-500/20" />;
            case "comment":
                return <MessageCircle className="h-4 w-4 text-blue-500" />;
            case "chat":
                return <MessageCircle className="h-4 w-4 text-cyan-500" />;
            case "post":
                return <FileText className="h-4 w-4 text-emerald-500" />;
            case "tool":
                return <Wrench className="h-4 w-4 text-purple-500" />;
            case "prompt":
                return <Sparkles className="h-4 w-4 text-amber-500" />;
            default:
                return <Bell className="h-4 w-4 text-primary" />;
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

    const getNotificationLabel = (notification: Notification) => {
        if (notification.type === "chat" && notification.actorName) {
            return notification.actorName;
        }
        return notification.type;
    };

    const getNotificationMessage = (notification: Notification) => {
        if (notification.type === "chat" && notification.actorName && notification.content) {
            return notification.content;
        }
        return notification.content;
    };

    const getHref = (notification: Notification) => {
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

    return (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-88 rounded-xl border border-border bg-card shadow-xl z-[60] overflow-hidden">
            <div className="flex items-center justify-between border-b border-border p-4 bg-card">
                <h3 className="font-semibold text-foreground">Notifications</h3>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onMarkAllRead();
                    }}
                    className="text-xs text-primary hover:underline"
                >
                    Mark all as read
                </button>
            </div>
            <div className="max-h-[400px] overflow-y-auto bg-card divide-y divide-border">
                {initialNotifications.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                        <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                        No notifications yet
                    </div>
                ) : (
                    initialNotifications
                        .filter((notification) => notification.type !== "chat")
                        .map((notification) => {
                            const href = getHref(notification);

                            return (
                                <Link
                                    key={notification.id}
                                    href={href}
                                    onClick={() => handleNotificationClick(notification.id)}
                                    className={`flex gap-3 p-4 transition-all hover:bg-secondary/70 cursor-pointer relative ${
                                        !notification.read ? "bg-primary/5" : "bg-card"
                                    }`}
                                >
                                    {notification.actorAvatar && notification.type === "chat" ? (
                                        <div className="mt-0.5 h-8 w-8 flex-shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                                            <img
                                                src={notification.actorAvatar}
                                                alt={notification.actorName || "Sender"}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                    ) : (
                                        <div className={`mt-0.5 h-8 w-8 flex-shrink-0 rounded-full flex items-center justify-center ${getNotificationBg(notification.type)}`}>
                                            {getNotificationIcon(notification.type)}
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between mb-1">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                {getNotificationLabel(notification)}
                                            </p>
                                            {!notification.read && (
                                                <div className="h-2 w-2 rounded-full bg-primary" />
                                            )}
                                        </div>
                                        <p className="text-xs text-foreground font-medium leading-relaxed break-words">
                                            {getNotificationMessage(notification)}
                                        </p>
                                        <p className="mt-1 text-[10px] text-muted-foreground">
                                            {new Date(notification.timestamp).toLocaleString()}
                                        </p>
                                    </div>
                                </Link>
                            );
                        })
                )}
            </div>
            <div className="border-t border-border p-3 text-center bg-secondary/10">
                <Link
                    href="/notifications"
                    onClick={() => onClose?.()}
                    className="text-xs font-medium text-primary hover:underline transition-colors block"
                >
                    View all notifications
                </Link>
            </div>
        </div>
    );
}
