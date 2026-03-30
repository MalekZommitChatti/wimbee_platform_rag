"use client";

import { Bell } from "lucide-react";
import { Notification } from "@/services/NotificationService";

interface NotificationDropdownProps {
    notifications: Notification[];
    onMarkAllRead: () => void;
}

export function NotificationDropdown({ notifications, onMarkAllRead }: NotificationDropdownProps) {
    const handleViewAll = () => {
        alert("Notifications page coming soon!");
    };

    return (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-card shadow-xl z-50">
            <div className="flex items-center justify-between border-b border-border p-4">
                <h3 className="font-semibold text-foreground">Notifications</h3>
                <button
                    onClick={onMarkAllRead}
                    className="text-xs text-primary hover:underline"
                >
                    Mark all as read
                </button>
            </div>
            <div className="max-h-[400px] overflow-y-auto">
                {notifications.length === 0 ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                        No notifications
                    </div>
                ) : (
                    notifications.map((notification) => (
                        <div
                            key={notification.id}
                            className={`flex gap-3 border-b border-border p-4 transition-colors hover:bg-secondary/50 ${!notification.read ? "bg-secondary/20" : ""
                                }`}
                        >
                            <div className="mt-1 h-8 w-8 flex-shrink-0 rounded-full bg-primary/10 p-2 text-primary">
                                <Bell className="h-4 w-4" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-medium text-foreground uppercase tracking-wider text-[10px]">{notification.type}</p>
                                <p className="text-xs text-muted-foreground">{notification.content}</p>
                                <p className="mt-1 text-xs text-muted-foreground">{notification.timestamp}</p>
                            </div>
                            {!notification.read && (
                                <div className="mt-2 h-2 w-2 rounded-full bg-primary" />
                            )}
                        </div>
                    ))
                )}
            </div>
            <div className="border-t border-border p-2 text-center">
                <button
                    onClick={handleViewAll}
                    className="text-xs text-muted-foreground hover:text-foreground"
                >
                    View all notifications
                </button>
            </div>
        </div>
    );
}
