"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MessageSquare, Loader2 } from "lucide-react";
import { chatService, ConversationItem } from "@/services/ChatService";

interface MessagesDropdownProps {
    conversations?: ConversationItem[];
}

export function MessagesDropdown({ conversations: externalConversations }: MessagesDropdownProps) {
    const [conversations, setConversations] = useState<ConversationItem[]>(externalConversations || []);
    const [loading, setLoading] = useState(!externalConversations);

    useEffect(() => {
        if (externalConversations) {
            setConversations(externalConversations);
            setLoading(false);
            return;
        }
        // Only fetch if not provided externally
        chatService.getConversations().then(list => {
            setConversations(list);
            setLoading(false);
        }).catch(() => setLoading(false));
    }, [externalConversations]);

    const formatTimestamp = (timeString: string) => {
        try {
            const date = new Date(timeString);
            const now = new Date();
            const isToday = date.toDateString() === now.toDateString();
            if (isToday) {
                return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            const yesterday = new Date(now);
            yesterday.setDate(yesterday.getDate() - 1);
            if (date.toDateString() === yesterday.toDateString()) {
                return "Yesterday";
            }
            return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        } catch {
            return "";
        }
    };

    // Show only the 5 most recent conversations
    const recentConversations = conversations.slice(0, 5);

    return (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-card shadow-xl z-50">
            <div className="flex items-center justify-between border-b border-border p-4">
                <h3 className="font-semibold text-foreground">Messages</h3>
                <Link href="/messages" className="text-xs text-primary hover:underline">New Message</Link>
            </div>
            <div className="max-h-[400px] overflow-y-auto">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                        <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
                        <p className="text-sm text-muted-foreground">Loading messages...</p>
                    </div>
                ) : recentConversations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                        <MessageSquare className="h-10 w-10 text-muted-foreground/30 mb-2" />
                        <p className="text-sm text-muted-foreground">No messages yet</p>
                        <p className="text-xs text-muted-foreground/60 mt-1">Start a conversation from the Network page</p>
                    </div>
                ) : (
                    recentConversations.map((conv) => (
                        <Link
                            key={conv.id}
                            href={`/messages?conversation=${conv.id}`}
                            className={`flex gap-3 border-b border-border p-4 transition-colors hover:bg-secondary/50 ${conv.unreadCount > 0 ? "bg-primary/5" : ""}`}
                        >
                            <div className="relative h-10 w-10 flex-shrink-0">
                                <img
                                    src={conv.partnerAvatar}
                                    alt={conv.partnerName}
                                    className="h-full w-full rounded-full object-cover border border-border bg-secondary"
                                />
                            </div>
                            <div className="flex-1 overflow-hidden">
                                <div className="flex items-center justify-between">
                                    <p className={`truncate text-sm ${conv.unreadCount > 0 ? "font-bold text-foreground" : "font-medium text-foreground"}`}>
                                        {conv.partnerName}
                                    </p>
                                    <p className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                                        {formatTimestamp(conv.lastMessageTime)}
                                    </p>
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                    <p className={`truncate text-xs ${conv.unreadCount > 0 ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                                        {conv.lastMessage}
                                    </p>
                                    {conv.unreadCount > 0 && (
                                        <span className="min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex-shrink-0">
                                            {conv.unreadCount}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </Link>
                    ))
                )}
            </div>
            <div className="border-t border-border p-2 text-center">
                <Link href="/messages" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                    View all messages
                </Link>
            </div>
        </div>
    );
}
