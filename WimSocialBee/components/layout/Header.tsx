"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Search, Bell, MessageSquare, Shield, User, LogOut, Menu, Moon, Sun, Loader2 } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { NotificationDropdown } from "./NotificationDropdown";
import { MessagesDropdown } from "./MessagesDropdown";
import { notificationService, Notification } from "@/services/NotificationService";
import { searchService } from "@/services/SearchService";
import { SearchResult } from "@/types/types";
import { supabaseClient } from "@/lib/supabase-client";
import { chatService, ConversationItem } from "@/services/ChatService";

interface HeaderProps {
    mobileMenuOpen: boolean;
    setMobileMenuOpen: (open: boolean) => void;
}

export function Header({ mobileMenuOpen, setMobileMenuOpen }: HeaderProps) {
    const { currentUser: user, logout } = useAuth();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showMessages, setShowMessages] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showSearch, setShowSearch] = useState(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadMsgCount, setUnreadMsgCount] = useState(0);
    const [messageConversations, setMessageConversations] = useState<ConversationItem[]>([]);
    const notificationRef = useRef<HTMLDivElement>(null);
    const messageRef = useRef<HTMLDivElement>(null);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLDivElement>(null);

    // Load conversations for messages dropdown and compute unread count
    const loadMessageConversations = useCallback(async () => {
        try {
            const list = await chatService.getConversations();
            setMessageConversations(list);
            const totalUnread = list.reduce((sum, c) => sum + c.unreadCount, 0);
            setUnreadMsgCount(totalUnread);
        } catch (err) {
            console.error("Failed to load message conversations:", err);
        }
    }, []);

    useEffect(() => {
        setMounted(true);
        loadNotifications();
        loadMessageConversations();

        function handleClickOutside(event: MouseEvent) {
            if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
                setShowNotifications(false);
            }
            if (messageRef.current && !messageRef.current.contains(event.target as Node)) {
                setShowMessages(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setShowUserMenu(false);
            }
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setShowSearch(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Setup Supabase Realtime subscription for current user's notifications
    useEffect(() => {
        if (!user?.id) return;

        const handleIncomingNotification = (raw: any) => {
            if (!raw || !raw.id || raw.type === 'chat') return;

            const activeConversationId = typeof window !== 'undefined'
                ? new URLSearchParams(window.location.search).get('conversation')
                : null;

            if (raw.type === 'chat' && activeConversationId && raw.content && typeof raw.content === 'string' && raw.content.includes(`"conversationId":"${activeConversationId}"`)) {
                if (raw.id) {
                    setNotifications((prev) => prev.map((n) => (n.id === raw.id ? { ...n, read: true } : n)));
                }
                return;
            }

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

            setNotifications((prev) => {
                if (prev.some((n) => n.id === formatted.id)) {
                    return prev;
                }
                return [formatted, ...prev];
            });
        };

        const channel = supabaseClient
            .channel(`user-notifications-${user.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'Notification',
                    filter: `userId=eq.${user.id}`
                },
                (payload) => handleIncomingNotification(payload.new)
            )
            .on(
                'broadcast',
                { event: 'new-notification' },
                (payload) => handleIncomingNotification(payload.payload)
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'Notification',
                    filter: `userId=eq.${user.id}`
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
    }, [user?.id]);

    // Listen for incoming direct messages to update badge in real time
    useEffect(() => {
        if (!user?.id) return;

        const dmChannel = supabaseClient.channel(`user-chat-${user.id}`);

        dmChannel
            .on('broadcast', { event: 'incoming-direct-message' }, async (payload) => {
                const incoming = payload.payload as any;
                const activeConversationId = typeof window !== 'undefined'
                    ? new URLSearchParams(window.location.search).get('conversation')
                    : null;

                if (activeConversationId && incoming?.conversationId === activeConversationId) {
                    await loadMessageConversations();
                    return;
                }

                await loadMessageConversations();
            })
            .subscribe();

        return () => {
            supabaseClient.removeChannel(dmChannel);
        };
    }, [user?.id, loadMessageConversations]);

    const loadNotifications = async () => {
        const loaded = await notificationService.getAllNotifications();
        setNotifications(loaded);
    };

    const handleMarkAllRead = async () => {
        await notificationService.markAllAsRead();
        await loadNotifications();
    };

    const handleMarkRead = async (id: string) => {
        await notificationService.markAsRead(id);
        // Optimistic update of local state
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
        setShowNotifications(false);
    };

    const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const query = e.target.value;
        setSearchQuery(query);
        if (query.trim().length > 0) {
            setIsSearching(true);
            try {
                const results = await searchService.search(query);
                setSearchResults(results);
                setShowSearch(true);
            } catch (err) {
                console.error("Search error:", err);
            } finally {
                setIsSearching(false);
            }
        } else {
            setSearchResults([]);
            setShowSearch(false);
            setIsSearching(false);
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

    function Avatar({ name, src, size = 32, className = "" }: { name: string; src?: string | null; size?: number; className?: string }) {
        const [imgError, setImgError] = useState(false);
        const getInitials = (fullName: string) => {
            if (!fullName) return "";
            const parts = fullName.trim().split(/\s+/).filter(Boolean);
            if (parts.length === 0) return "";
            if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
            const first = parts[0].charAt(0).toUpperCase();
            const last = parts[parts.length - 1].charAt(0).toUpperCase();
            return `${first}${last}`;
        };

        const initials = getInitials(name) || name.charAt(0).toUpperCase();

        if (src && !imgError) {
            return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt={name}
                    width={size}
                    height={size}
                    onError={() => setImgError(true)}
                    className={`h-${Math.floor(size / 4)} w-${Math.floor(size / 4)} object-cover ${className}`}
                />
            );
        }

        return (
            <div className={`flex h-${Math.floor(size / 4)} w-${Math.floor(size / 4)} items-center justify-center rounded-full bg-secondary text-sm font-semibold text-foreground ${className}`}>
                {initials}
            </div>
        );
    }

    // Remove the early return so the header container always renders
    // if (!user) return null;

    return (
        <header className="fixed top-0 right-0 left-0 lg:left-64 z-30 flex h-16 items-center justify-between border-b border-border bg-card/80 px-4 sm:px-6 backdrop-blur-xl">
            <div className="flex items-center gap-3 sm:gap-6 flex-1">
                {/* Mobile menu button */}
                <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    className="lg:hidden rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                >
                    <Menu className="h-5 w-5" />
                </button>

                {/* Search bar - hidden on small screens */}
                <div className="relative hidden sm:block flex-1 max-w-md lg:max-w-lg" ref={searchRef}>
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                        {isSearching ? (
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        ) : (
                            <Search className="h-4 w-4 text-muted-foreground" />
                        )}
                    </div>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={handleSearch}
                        onFocus={() => searchQuery.trim().length > 0 && setShowSearch(true)}
                        className="block w-full rounded-xl border-none bg-secondary/50 py-2 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-accent/20"
                        placeholder="Search colleagues, posts, or AI tools..."
                    />

                    {/* Search Results Dropdown */}
                    {showSearch && searchResults.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 rounded-xl border border-border bg-card shadow-xl z-50 max-h-96 overflow-y-auto">
                            <div className="p-2 space-y-1">
                                {searchResults.map((result) => (
                                    <Link
                                        key={result.id}
                                        href={result.href}
                                        onClick={() => {
                                            setShowSearch(false);
                                            setSearchQuery("");
                                        }}
                                        className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary transition-colors"
                                    >
                                        {result.type === 'user' ? (
                                            <div className="h-8 w-8 overflow-hidden rounded-full border border-border bg-secondary">
                                                <Avatar name={result.title} src={result.image || null} size={32} />
                                            </div>
                                        ) : (
                                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                                {result.icon ? <result.icon className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                                            </div>
                                        )}
                                        <div>
                                            <p className="text-sm font-medium text-foreground">{result.title}</p>
                                            <p className="text-xs text-muted-foreground">{result.subtitle}</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Mobile search icon */}
                <button className="sm:hidden rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors">
                    <Search className="h-5 w-5" />
                </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
                {!user ? (
                    <Link 
                        href="/login"
                        className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90"
                    >
                        Sign In
                    </Link>
                ) : (
                    <>
                        {/* Theme Toggle */}
                        {mounted && (
                            <button
                                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                                className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                                aria-label="Toggle theme"
                            >
                                {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                            </button>
                        )}

                        <div className="relative" ref={messageRef}>
                            <button
                                onClick={() => {
                                    setShowMessages(!showMessages);
                                    setShowNotifications(false);
                                    setShowUserMenu(false);
                                    if (!showMessages) {
                                        // Reload conversations when opening
                                        loadMessageConversations();
                                    }
                                }}
                                className={`relative rounded-full p-2 transition-colors hover:bg-secondary hover:text-foreground ${showMessages ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
                            >
                                <MessageSquare className="h-5 w-5" />
                                {unreadMsgCount > 0 && (
                                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-card"></span>
                                )}
                            </button>
                            {showMessages && <MessagesDropdown conversations={messageConversations} />}
                        </div>

                        <div className="relative" ref={notificationRef}>
                            <button
                                onClick={() => {
                                    setShowNotifications(!showNotifications);
                                    setShowMessages(false);
                                    setShowUserMenu(false);
                                }}
                                className={`relative rounded-full p-2 transition-colors hover:bg-secondary hover:text-foreground ${showNotifications ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
                            >
                                <Bell className="h-5 w-5" />
                                {unreadCount > 0 && (
                                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-card"></span>
                                )}
                            </button>
                            {showNotifications && (
                                 <NotificationDropdown
                                    notifications={notifications}
                                    onMarkAllRead={handleMarkAllRead}
                                    onMarkRead={handleMarkRead}
                                    onClose={() => setShowNotifications(false)}
                                />
                            )}
                        </div>

                        <div className="relative pl-2" ref={userMenuRef}>
                            <button
                                onClick={() => {
                                    setShowUserMenu(!showUserMenu);
                                    setShowNotifications(false);
                                    setShowMessages(false);
                                }}
                                className="flex items-center gap-3 rounded-full p-1 transition-colors hover:bg-secondary/50"
                            >
                                <div className="flex flex-col items-end hidden md:flex">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-foreground">{user.name}</span>
                                    </div>
                                    <span className="text-xs text-muted-foreground">Employee</span>
                                </div>
                                <div className="h-9 w-9 overflow-hidden rounded-full border border-border bg-secondary">
                                    <Avatar name={user.name} src={user.avatar || null} size={36} />
                                </div>
                            </button>

                            {showUserMenu && (
                                <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-border bg-card p-2 shadow-lg ring-1 ring-black/5 focus:outline-none animate-in fade-in zoom-in-95 duration-200">
                                    <div className="px-2 py-1.5">
                                        <p className="text-sm font-medium text-foreground">{user.name}</p>
                                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                                    </div>
                                    <div className="my-1 h-px bg-border" />
                                    <a
                                        href="/profile"
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-secondary"
                                    >
                                        <User className="h-4 w-4" />
                                        Profile
                                    </a>
                                    <button
                                        onClick={() => logout()}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-red-500 transition-colors hover:bg-red-500/10"
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Sign Out
                                    </button>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

        </header>
    );
}
