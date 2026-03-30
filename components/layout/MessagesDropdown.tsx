"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";

export function MessagesDropdown() {
    const messages: any[] = [];

    return (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-card shadow-xl z-50">
            <div className="flex items-center justify-between border-b border-border p-4">
                <h3 className="font-semibold text-foreground">Messages</h3>
                <Link href="/messages" className="text-xs text-primary hover:underline">New Message</Link>
            </div>
            <div className="max-h-[400px] overflow-y-auto">
                {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                        <MessageSquare className="h-10 w-10 text-muted-foreground/30 mb-2" />
                        <p className="text-sm text-muted-foreground">No new messages</p>
                    </div>
                ) : (
                    messages.map((msg) => (
                        <Link
                            key={msg.id}
                            href="/messages"
                            className="flex gap-3 border-b border-border p-4 transition-colors hover:bg-secondary/50"
                        >
                            <div className="relative h-10 w-10 flex-shrink-0">
                                <img
                                    src={msg.avatar}
                                    alt={msg.user}
                                    className="h-full w-full rounded-full object-cover"
                                />
                                <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 ring-2 ring-card" />
                            </div>
                            <div className="flex-1 overflow-hidden">
                                <div className="flex items-center justify-between">
                                    <p className="truncate text-sm font-medium text-foreground">{msg.user}</p>
                                    <p className="text-xs text-muted-foreground">{msg.time}</p>
                                </div>
                                <p className="truncate text-xs text-muted-foreground">{msg.message}</p>
                            </div>
                            {msg.unread > 0 && (
                                <div className="mt-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-white">
                                    {msg.unread}
                                </div>
                            )}
                        </Link>
                    ))
                )}
            </div>
            <div className="border-t border-border p-2 text-center">
                <Link href="/messages" className="text-xs text-muted-foreground hover:text-foreground">
                    View all messages
                </Link>
            </div>
        </div>
    );
}
