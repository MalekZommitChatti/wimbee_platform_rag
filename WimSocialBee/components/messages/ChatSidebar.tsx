"use client";

import { useState, useEffect } from "react";
import { Search, Plus, UserPlus, X } from "lucide-react";
import { ConversationItem } from "@/services/ChatService";
import { userService } from "@/services/UserService";
import { User } from "@/types/types";

interface ChatSidebarProps {
    conversations: ConversationItem[];
    selectedId: string | null;
    onlineUserIds: Set<string>;
    typingUserIds: Set<string>;
    currentUserId?: string;
    onSelect: (id: string) => void;
    onStartNewChat: (partnerId: string) => void;
}

export function ChatSidebar({
    conversations,
    selectedId,
    onlineUserIds,
    typingUserIds,
    currentUserId,
    onSelect,
    onStartNewChat
}: ChatSidebarProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [showNewChatModal, setShowNewChatModal] = useState(false);
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [userSearch, setUserSearch] = useState("");
    const [loadingUsers, setLoadingUsers] = useState(false);

    useEffect(() => {
        if (showNewChatModal && allUsers.length === 0) {
            setLoadingUsers(true);
            userService.getAllUsers().then(users => {
                setAllUsers(users.filter(u => u.id !== currentUserId));
                setLoadingUsers(false);
            }).catch(() => setLoadingUsers(false));
        }
    }, [showNewChatModal, allUsers.length, currentUserId]);

    const filteredConversations = conversations.filter(c =>
        c.partnerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredUsers = allUsers.filter(u =>
        u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
        (u.jobTitle && u.jobTitle.toLowerCase().includes(userSearch.toLowerCase()))
    );

    const formatTimestamp = (timeString: string) => {
        try {
            const date = new Date(timeString);
            const now = new Date();
            const isToday = date.toDateString() === now.toDateString();
            if (isToday) {
                return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        } catch {
            return "";
        }
    };

    return (
        <div className="flex flex-col h-full bg-card border-r border-border select-none">
            {/* Header */}
            <div className="p-4 border-b border-border space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground">Messages</h2>
                    <button
                        onClick={() => setShowNewChatModal(true)}
                        className="p-2 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        title="New message"
                    >
                        <Plus className="w-4 h-4" />
                    </button>
                </div>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search conversations..."
                        className="w-full bg-secondary/70 text-foreground rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-muted-foreground"
                    />
                </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto divide-y divide-border/40">
                {filteredConversations.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground text-xs">
                        {searchQuery ? "No conversations found" : "No messages yet. Start a new chat!"}
                    </div>
                ) : (
                    filteredConversations.map((conv) => {
                        const isOnline = onlineUserIds.has(conv.partnerId);
                        const isTyping = typingUserIds.has(conv.partnerId);
                        const isSelected = selectedId === conv.id;

                        return (
                            <button
                                key={conv.id}
                                onClick={() => onSelect(conv.id)}
                                className={`w-full flex items-center gap-3 p-3.5 text-left transition-colors relative ${
                                    isSelected
                                        ? "bg-secondary border-l-4 border-primary"
                                        : "hover:bg-secondary/40 border-l-4 border-transparent"
                                }`}
                            >
                                <div className="relative flex-shrink-0">
                                    <img
                                        src={conv.partnerAvatar}
                                        alt={conv.partnerName}
                                        className="w-11 h-11 rounded-full object-cover border border-border bg-secondary"
                                    />
                                    {isOnline && (
                                        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-card ring-1 ring-black/5" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline mb-0.5">
                                        <span className={`font-semibold text-xs truncate ${isSelected ? "text-primary" : "text-foreground"}`}>
                                            {conv.partnerName}
                                        </span>
                                        <span className="text-[10px] text-muted-foreground whitespace-nowrap ml-2">
                                            {formatTimestamp(conv.lastMessageTime)}
                                        </span>
                                    </div>

                                    <div className="flex justify-between items-center gap-2">
                                        {isTyping ? (
                                            <p className="text-xs text-primary font-medium italic truncate animate-pulse">
                                                typing...
                                            </p>
                                        ) : (
                                            <p className={`text-xs truncate ${conv.unreadCount > 0 ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                                                {conv.lastMessage}
                                            </p>
                                        )}

                                        {conv.unreadCount > 0 && (
                                            <span className="min-w-4 h-4 px-1 flex items-center justify-center bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex-shrink-0">
                                                {conv.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })
                )}
            </div>

            {/* New Chat Modal */}
            {showNewChatModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between p-4 border-b border-border">
                            <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                                <UserPlus className="w-4 h-4 text-primary" />
                                Start a Conversation
                            </h3>
                            <button
                                onClick={() => setShowNewChatModal(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 border-b border-border">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={userSearch}
                                    onChange={(e) => setUserSearch(e.target.value)}
                                    placeholder="Search colleague..."
                                    className="w-full bg-secondary/60 text-foreground rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                    autoFocus
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {loadingUsers ? (
                                <div className="p-6 text-center text-xs text-muted-foreground">Loading colleagues...</div>
                            ) : filteredUsers.length === 0 ? (
                                <div className="p-6 text-center text-xs text-muted-foreground">No colleagues found</div>
                            ) : (
                                filteredUsers.map((user) => {
                                    const isOnline = onlineUserIds.has(user.id);
                                    return (
                                        <button
                                            key={user.id}
                                            onClick={() => {
                                                setShowNewChatModal(false);
                                                onStartNewChat(user.id);
                                            }}
                                            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-secondary transition-colors text-left"
                                        >
                                            <div className="relative">
                                                <img
                                                    src={user.avatar}
                                                    alt={user.name}
                                                    className="w-9 h-9 rounded-full object-cover border border-border"
                                                />
                                                {isOnline && (
                                                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 border border-card" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-xs text-foreground truncate">{user.name}</p>
                                                <p className="text-[11px] text-muted-foreground truncate">{user.jobTitle || user.role}</p>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
