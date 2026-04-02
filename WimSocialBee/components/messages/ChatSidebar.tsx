"use client";

import { Search, Plus } from "lucide-react";

interface Conversation {
    id: number;
    user: string;
    avatar: string;
    lastMessage: string;
    time: string;
    unread: number;
    status: 'online' | 'offline';
}

interface ChatSidebarProps {
    conversations: Conversation[];
    selectedId: number | null;
    onSelect: (id: number) => void;
}

export function ChatSidebar({ conversations, selectedId, onSelect }: ChatSidebarProps) {
    return (
        <div className="flex flex-col h-full bg-card rounded-l-xl border-r border-border">
            <div className="p-4 border-b border-border space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground">Messages</h2>
                    <button className="p-2 bg-primary/10 text-primary rounded-full hover:bg-primary/20 transition-colors">
                        <Plus className="w-5 h-5" />
                    </button>
                </div>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search chats..."
                        className="w-full bg-secondary text-foreground rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                {conversations.map((conv) => (
                    <button
                        key={conv.id}
                        onClick={() => onSelect(conv.id)}
                        className={`w-full flex items-center gap-3 p-4 hover:bg-secondary/50 transition-colors text-left ${selectedId === conv.id ? "bg-secondary/50 border-l-4 border-primary" : "border-l-4 border-transparent"
                            }`}
                    >
                        <div className="relative">
                            <img
                                src={conv.avatar}
                                alt={conv.user}
                                className="w-12 h-12 rounded-full object-cover"
                            />
                            {conv.status === 'online' && (
                                <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-card" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-baseline mb-1">
                                <span className={`font-semibold truncate ${selectedId === conv.id ? "text-primary" : "text-foreground"}`}>
                                    {conv.user}
                                </span>
                                <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                                    {conv.time}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <p className={`text-sm truncate pr-2 ${conv.unread > 0 ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                                    {conv.lastMessage}
                                </p>
                                {conv.unread > 0 && (
                                    <span className="w-5 h-5 flex items-center justify-center bg-primary text-primary-foreground text-xs rounded-full flex-shrink-0">
                                        {conv.unread}
                                    </span>
                                )}
                            </div>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
}
