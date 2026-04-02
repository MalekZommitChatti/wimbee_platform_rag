"use client";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Search, Bell, MessageSquare, Shield, User, LogOut, Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { NotificationDropdown } from "./NotificationDropdown";
import { MessagesDropdown } from "./MessagesDropdown";
import { notificationService, Notification } from "@/services/NotificationService";
import { searchService } from "@/services/SearchService";
import { SearchResult } from "@/types/types";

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
    const [showSearch, setShowSearch] = useState(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const notificationRef = useRef<HTMLDivElement>(null);
    const messageRef = useRef<HTMLDivElement>(null);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
        loadNotifications();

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
            const results = await searchService.search(query);
            setSearchResults(results);
            setShowSearch(true);
        } else {
            setSearchResults([]);
            setShowSearch(false);
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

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
                        <Search className="h-4 w-4 text-muted-foreground" />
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
                                                <img
                                                    src={result.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${result.title}`}
                                                    alt={result.title}
                                                    className="h-full w-full object-cover"
                                                />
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
                                }}
                                className={`relative rounded-full p-2 transition-colors hover:bg-secondary hover:text-foreground ${showMessages ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
                            >
                                <MessageSquare className="h-5 w-5" />
                            </button>
                            {showMessages && <MessagesDropdown />}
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
                                    <img
                                        src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`}
                                        alt="User Avatar"
                                        className="h-full w-full object-cover"
                                    />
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
                                        Modify Account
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
