"use client";

import { Bell } from "lucide-react";
import { Notification } from "@/services/NotificationService";
import Link from "next/link";

interface NotificationDropdownProps {
    notifications: Notification[];
    onMarkAllRead: () => void;
    onMarkRead: (id: string) => void;
}

export function NotificationDropdown({ notifications: initialNotifications, onMarkAllRead, onMarkRead }: NotificationDropdownProps) {
    const handleViewAll = () => {
        alert("Notifications page coming soon!");
    };

    const handleNotificationClick = (id: string) => {
        onMarkRead(id);
    };

    return (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-card shadow-xl z-[60] overflow-hidden">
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
            <div className="max-h-[400px] overflow-y-auto bg-card">
                {initialNotifications.length === 0 ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                        No notifications
                    </div>
                ) : (
                    initialNotifications.map((notification) => {
                        const getHref = () => {
                            switch (notification.type) {
                                case "post": return "/";
                                case "tool": return "/ai-tools";
                                case "prompt": return "/prompts";
                                default: return "/";
                            }
                        };

                        return (
                            <Link
                                key={notification.id}
                                href={getHref()}
                                onClick={() => handleNotificationClick(notification.id)}
                                className={`flex gap-3 border-b border-border p-4 transition-all hover:bg-secondary cursor-pointer relative ${!notification.read ? "bg-secondary/20" : "bg-card"
                                    }`}
                            >
                                <div className="mt-1 h-8 w-8 flex-shrink-0 rounded-full bg-primary/10 p-2 text-primary">
                                    <Bell className="h-4 w-4" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                        <p className="text-sm font-bold text-foreground uppercase tracking-wider text-[10px] opacity-70">
                                            {notification.type}
                                        </p>
                                        {!notification.read && (
                                            <div className="h-2 w-2 rounded-full bg-primary" />
                                        )}
                                    </div>
                                    <p className="text-xs text-foreground font-medium leading-relaxed">
                                        {notification.content}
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
                <button
                    onClick={handleViewAll}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                    View all notifications
                </button>
            </div>
        </div>
    );
}
