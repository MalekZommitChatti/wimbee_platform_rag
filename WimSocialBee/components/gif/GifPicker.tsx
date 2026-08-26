"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Search, Loader2, X, AlertCircle } from "lucide-react";

export interface GifItem {
    id: string;
    title: string;
    url: string;
    previewUrl: string;
    width?: number;
    height?: number;
}

// Rich fallback collection of popular reaction GIFs across categories
const CURATED_GIFS: Record<string, GifItem[]> = {
    trending: [
        {
            id: "curated-1",
            title: "Thumbs Up",
            url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
            previewUrl: "https://media.giphy.com/media/111ebonMs90YLu/200w.gif",
        },
        {
            id: "curated-2",
            title: "Celebration Dance",
            url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
            previewUrl: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif",
        },
        {
            id: "curated-3",
            title: "Applause Clapping",
            url: "https://media.giphy.com/media/ely3apij36BJhoZ234/giphy.gif",
            previewUrl: "https://media.giphy.com/media/ely3apij36BJhoZ234/200w.gif",
        },
        {
            id: "curated-4",
            title: "Mind Blown",
            url: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif",
            previewUrl: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif",
        },
        {
            id: "curated-5",
            title: "Agreed Nod",
            url: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif",
        },
        {
            id: "curated-6",
            title: "Excited Happy",
            url: "https://media.giphy.com/media/5GoVLqeAOo6PK/giphy.gif",
            previewUrl: "https://media.giphy.com/media/5GoVLqeAOo6PK/200w.gif",
        },
        {
            id: "curated-7",
            title: "Thank You",
            url: "https://media.giphy.com/media/3ohs7JG6cq7EWesFc4/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3ohs7JG6cq7EWesFc4/200w.gif",
        },
        {
            id: "curated-8",
            title: "Great Job High Five",
            url: "https://media.giphy.com/media/3oEjHV0z8S7WM4MwnK/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3oEjHV0z8S7WM4MwnK/200w.gif",
        },
    ],
    agree: [
        {
            id: "agree-1",
            title: "Yes Exactly",
            url: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif",
        },
        {
            id: "agree-2",
            title: "Thumbs Up Agree",
            url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
            previewUrl: "https://media.giphy.com/media/111ebonMs90YLu/200w.gif",
        },
        {
            id: "agree-3",
            title: "Nod of Approval",
            url: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/giphy.gif",
            previewUrl: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/200w.gif",
        },
        {
            id: "agree-4",
            title: "100 Percent",
            url: "https://media.giphy.com/media/3o7TKF5DTHxujom4HC/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3o7TKF5DTHxujom4HC/200w.gif",
        },
    ],
    clapping: [
        {
            id: "clap-1",
            title: "Clapping Applause",
            url: "https://media.giphy.com/media/ely3apij36BJhoZ234/giphy.gif",
            previewUrl: "https://media.giphy.com/media/ely3apij36BJhoZ234/200w.gif",
        },
        {
            id: "clap-2",
            title: "Standing Ovation",
            url: "https://media.giphy.com/media/l9TlXH4T2JU5W/giphy.gif",
            previewUrl: "https://media.giphy.com/media/l9TlXH4T2JU5W/200w.gif",
        },
        {
            id: "clap-3",
            title: "Slow Clap",
            url: "https://media.giphy.com/media/9g8PH1MbwTy4o/giphy.gif",
            previewUrl: "https://media.giphy.com/media/9g8PH1MbwTy4o/200w.gif",
        },
    ],
    excited: [
        {
            id: "exc-1",
            title: "Super Excited",
            url: "https://media.giphy.com/media/5GoVLqeAOo6PK/giphy.gif",
            previewUrl: "https://media.giphy.com/media/5GoVLqeAOo6PK/200w.gif",
        },
        {
            id: "exc-2",
            title: "Party Celebrate",
            url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
            previewUrl: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif",
        },
        {
            id: "exc-3",
            title: "Mind Blown Wow",
            url: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif",
            previewUrl: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif",
        },
    ],
    thanks: [
        {
            id: "thx-1",
            title: "Thank You Bow",
            url: "https://media.giphy.com/media/3ohs7JG6cq7EWesFc4/giphy.gif",
            previewUrl: "https://media.giphy.com/media/3ohs7JG6cq7EWesFc4/200w.gif",
        },
        {
            id: "thx-2",
            title: "Much Appreciated",
            url: "https://media.giphy.com/media/26gsjCZpPolPr3sBy/giphy.gif",
            previewUrl: "https://media.giphy.com/media/26gsjCZpPolPr3sBy/200w.gif",
        },
    ],
};

const CATEGORIES = [
    { id: "trending", label: "🔥 Trending" },
    { id: "agree", label: "👍 Agree" },
    { id: "clapping", label: "👏 Clapping" },
    { id: "excited", label: "🚀 Excited" },
    { id: "thanks", label: "🙏 Thanks" },
];

interface GifPickerProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectGif: (gifUrl: string) => void;
}

export function GifPicker({ isOpen, onClose, onSelectGif }: GifPickerProps) {
    const [query, setQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState("trending");
    const [gifs, setGifs] = useState<GifItem[]>(CURATED_GIFS.trending);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Focus search input when opened
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isOpen]);

    // Handle outside click
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen, onClose]);

    // Search or load category GIFs
    const searchGifs = useCallback(async (searchQuery: string) => {
        const trimmed = searchQuery.trim().toLowerCase();

        if (!trimmed) {
            setGifs(CURATED_GIFS[activeCategory] || CURATED_GIFS.trending);
            setIsLoading(false);
            setError(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            // First attempt: GIPHY public beta search API
            const GIPHY_API_KEY = "dc6zaTOxFJmzC"; // standard public beta key
            const res = await fetch(
                `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(
                    trimmed
                )}&limit=16&rating=g`
            );

            if (res.ok) {
                const data = await res.json();
                if (data.data && Array.isArray(data.data) && data.data.length > 0) {
                    const mapped: GifItem[] = data.data.map((item: any) => ({
                        id: item.id,
                        title: item.title || "GIF",
                        url: item.images?.original?.url || item.images?.downsized_medium?.url || item.images?.fixed_height?.url,
                        previewUrl: item.images?.fixed_height_small?.url || item.images?.preview_gif?.url || item.images?.fixed_width?.url || item.images?.original?.url,
                    }));
                    setGifs(mapped.filter((g) => Boolean(g.url)));
                    setIsLoading(false);
                    return;
                }
            }

            // Fallback: search local curated GIFs
            const matchedFallback: GifItem[] = [];
            Object.values(CURATED_GIFS).forEach((list) => {
                list.forEach((g) => {
                    if (
                        g.title.toLowerCase().includes(trimmed) &&
                        !matchedFallback.some((m) => m.id === g.id)
                    ) {
                        matchedFallback.push(g);
                    }
                });
            });

            if (matchedFallback.length > 0) {
                setGifs(matchedFallback);
            } else {
                setGifs(CURATED_GIFS.trending);
            }
        } catch (err) {
            console.warn("[GIF_PICKER_SEARCH_FALLBACK]", err);
            // Graceful fallback to curated
            setGifs(CURATED_GIFS.trending);
        } finally {
            setIsLoading(false);
        }
    }, [activeCategory]);

    // Debounce search query
    useEffect(() => {
        if (!isOpen) return;
        if (!query) {
            setGifs(CURATED_GIFS[activeCategory] || CURATED_GIFS.trending);
            return;
        }

        const timer = setTimeout(() => {
            searchGifs(query);
        }, 300);

        return () => clearTimeout(timer);
    }, [query, isOpen, activeCategory, searchGifs]);

    const handleCategoryClick = (catId: string) => {
        setActiveCategory(catId);
        setQuery("");
        setGifs(CURATED_GIFS[catId] || CURATED_GIFS.trending);
    };

    if (!isOpen) return null;

    return (
        <div
            ref={popoverRef}
            className="absolute bottom-full left-0 mb-2 z-50 w-80 sm:w-96 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150"
            onClick={(e) => e.stopPropagation()}
        >
            {/* Header / Search Input */}
            <div className="p-3 border-b border-border bg-card space-y-2">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Choose a GIF
                    </span>
                    <button
                        onClick={onClose}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search GIFs..."
                        className="w-full rounded-xl border border-border bg-secondary/40 pl-9 pr-8 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    {query && (
                        <button
                            onClick={() => setQuery("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                {/* Category Chips */}
                {!query && (
                    <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none text-[11px]">
                        {CATEGORIES.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleCategoryClick(cat.id)}
                                className={`shrink-0 rounded-full px-2.5 py-1 font-medium transition-colors ${
                                    activeCategory === cat.id
                                        ? "bg-primary text-primary-foreground font-semibold"
                                        : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                }`}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* GIFs Grid */}
            <div className="max-h-64 overflow-y-auto p-2 scrollbar-thin">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        <span>Searching GIFs...</span>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-xs text-muted-foreground">
                        <AlertCircle className="h-5 w-5 text-red-500" />
                        <span>{error}</span>
                    </div>
                ) : gifs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                        No GIFs found. Try another search term.
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        {gifs.map((gif) => (
                            <button
                                key={gif.id}
                                type="button"
                                onClick={() => {
                                    onSelectGif(gif.url);
                                    onClose();
                                }}
                                className="group relative aspect-video overflow-hidden rounded-xl bg-secondary/40 border border-border/50 hover:border-primary hover:shadow-md transition-all active:scale-95"
                            >
                                <img
                                    src={gif.previewUrl || gif.url}
                                    alt={gif.title}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
