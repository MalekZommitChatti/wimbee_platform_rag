"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { CreatePost } from "./CreatePost";
import { PostCard } from "./PostCard";
import { postService, POSTS_PAGE_SIZE } from "@/services/PostService";
import { Post } from "@/types/types";
import AnnouncementsFeedSection from "@/components/announcements/AnnouncementsFeedSection";

function mergePosts(existing: Post[], incoming: Post[]): Post[] {
    if (incoming.length === 0) return existing;
    const seen = new Set(existing.map((p) => p.id));
    const unique = incoming.filter((p) => !seen.has(p.id));
    return unique.length === 0 ? existing : [...existing, ...unique];
}

/** Skeleton placeholder rendered while posts are loading */
function PostSkeleton() {
    return (
        <div className="rounded-2xl border border-border bg-card p-4 animate-pulse space-y-3">
            <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-muted" />
                <div className="space-y-1.5 flex-1">
                    <div className="h-3 w-32 rounded bg-muted" />
                    <div className="h-2.5 w-20 rounded bg-muted/70" />
                </div>
            </div>
            <div className="space-y-2">
                <div className="h-3 w-full rounded bg-muted" />
                <div className="h-3 w-5/6 rounded bg-muted" />
                <div className="h-3 w-4/6 rounded bg-muted/70" />
            </div>
            <div className="flex gap-4 pt-1 border-t border-border">
                <div className="h-7 w-20 rounded-lg bg-muted" />
                <div className="h-7 w-24 rounded-lg bg-muted" />
            </div>
        </div>
    );
}

export function Feed() {
    const [posts, setPosts] = useState<Post[]>([]);
    const [hasMore, setHasMore] = useState(true);
    const [isInitialLoading, setIsInitialLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const { currentUser } = useAuth();

    const offsetRef = useRef(0);
    const isFetchingRef = useRef(false);
    const hasMoreRef = useRef(true);

    const fetchPosts = useCallback(async (reset = false) => {
        if (isFetchingRef.current) return;
        if (!reset && !hasMoreRef.current) return;

        isFetchingRef.current = true;

        if (reset) {
            offsetRef.current = 0;
            hasMoreRef.current = true;
            setHasMore(true);
            setIsInitialLoading(true);
        } else {
            setIsLoadingMore(true);
        }

        try {
            const { posts: fetchedPosts, hasMore: more } = await postService.getPostsPage(
                offsetRef.current,
                POSTS_PAGE_SIZE
            );

            offsetRef.current += fetchedPosts.length;
            hasMoreRef.current = more;
            setHasMore(more);

            setPosts((prev) => (reset ? fetchedPosts : mergePosts(prev, fetchedPosts)));
        } finally {
            isFetchingRef.current = false;
            setIsInitialLoading(false);
            setIsLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        fetchPosts(true);
    }, [fetchPosts]);

    const observerRef = useRef<IntersectionObserver | null>(null);

    const loadMoreSentinelRef = useCallback(
        (node: HTMLDivElement | null) => {
            if (observerRef.current) {
                observerRef.current.disconnect();
                observerRef.current = null;
            }
            if (!node) return;

            observerRef.current = new IntersectionObserver(
                (entries) => {
                    if (entries[0]?.isIntersecting && hasMoreRef.current && !isFetchingRef.current) {
                        fetchPosts(false);
                    }
                },
                { rootMargin: "300px" }
            );

            observerRef.current.observe(node);
        },
        [fetchPosts]
    );

    useEffect(() => {
        return () => {
            if (observerRef.current) {
                observerRef.current.disconnect();
            }
        };
    }, []);

    const handlePostCreated = useCallback(
        async (
            content: string, 
            image?: string, 
            gifUrl?: string, 
            audience: "public" | "connections" | "none" | "groups" = "public", 
            groupIds: string[] = [],
            postType: string = "discussion",
            pollOptions: string[] = [],
            pollEndsAt?: string
        ) => {
            if (!currentUser) return;

            const created = await postService.createPost(content, {
                name: currentUser.name,
                role: currentUser.jobTitle || "Employee",
                avatar: currentUser.avatar,
            }, image, gifUrl, audience, groupIds, postType, pollOptions, pollEndsAt);

            if (created && created.id) {
                // Directly prepend the returned Post without making a second network round-trip
                setPosts((prev) => mergePosts([], [created as Post, ...prev.filter((p) => p.id !== created.id)]));
            } else {
                await fetchPosts(true);
            }
        },
        [currentUser, fetchPosts]
    );

    const handleDeletePost = useCallback(async (id: string) => {
        await postService.deletePost(id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
    }, []);

    const handleUpdatePost = useCallback(async (id: string, content: string) => {
        await postService.updatePost(id, content);
        setPosts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, content } : p))
        );
    }, []);

    return (
        <div className="px-6 py-8 mx-auto max-w-3xl">
            {/* Announcements load independently */}
            <AnnouncementsFeedSection />

            {/* CreatePost always visible — groups fetch independently inside */}
            <CreatePost onPostCreated={handlePostCreated} />

            <div className="space-y-4">
                {isInitialLoading ? (
                    // Skeleton cards — same shape as real posts, page stays interactive
                    <>
                        <PostSkeleton />
                        <PostSkeleton />
                        <PostSkeleton />
                    </>
                ) : (
                    <>
                        {posts.length === 0 ? (
                            <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
                                No posts yet. Be the first to share something!
                            </div>
                        ) : (
                            posts.map((post) => (
                                <PostCard
                                    key={post.id}
                                    {...post}
                                    onDelete={handleDeletePost}
                                    onUpdate={handleUpdatePost}
                                />
                            ))
                        )}

                        {/* Infinite scroll sentinel */}
                        <div ref={loadMoreSentinelRef} className="h-1" aria-hidden="true" />

                        {isLoadingMore && (
                            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                                <span>Loading more posts...</span>
                            </div>
                        )}

                        {!hasMore && posts.length > 0 && (
                            <p className="text-center text-sm text-muted-foreground py-4">
                                You&apos;ve reached the end of the feed
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
