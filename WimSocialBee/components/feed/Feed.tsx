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

export function Feed() {
    const [posts, setPosts] = useState<Post[]>([]);
    const [hasMore, setHasMore] = useState(true);
    const [isInitialLoading, setIsInitialLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const { currentUser } = useAuth();

    const offsetRef = useRef(0);
    const isFetchingRef = useRef(false);
    const hasMoreRef = useRef(true);
    const loadMoreRef = useRef<HTMLDivElement>(null);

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

    useEffect(() => {
        const sentinel = loadMoreRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    fetchPosts(false);
                }
            },
            { rootMargin: "200px" }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [fetchPosts]);

    const handlePostCreated = async (
        content: string, 
        image?: string, 
        gifUrl?: string, 
        audience: "public" | "groups" = "public", 
        groupIds: string[] = []
    ) => {
        if (!currentUser) return;

        const created = await postService.createPost(content, {
            name: currentUser.name,
            role: currentUser.jobTitle || "Employee",
            avatar: currentUser.avatar,
        }, image, gifUrl, audience, groupIds);

        const newPost = await postService.getPostById(created.id);
        if (newPost) {
            setPosts((prev) => mergePosts([], [newPost, ...prev.filter((p) => p.id !== newPost.id)]));
        } else {
            await fetchPosts(true);
        }
    };

    const handleDeletePost = async (id: string) => {
        await postService.deletePost(id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
    };

    const handleUpdatePost = async (id: string, content: string) => {
        await postService.updatePost(id, content);
        setPosts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, content } : p))
        );
    };

    return (
        <div className="px-6 py-8 mx-auto max-w-3xl">
            <AnnouncementsFeedSection />
            <CreatePost onPostCreated={handlePostCreated} />
            {isInitialLoading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="space-y-4">
                    {posts.map((post) => (
                        <PostCard
                            key={post.id}
                            {...post}
                            onDelete={handleDeletePost}
                            onUpdate={handleUpdatePost}
                        />
                    ))}
                    <div ref={loadMoreRef} className="h-1" aria-hidden="true" />
                    {isLoadingMore && (
                        <div className="flex justify-center py-6">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        </div>
                    )}
                    {!hasMore && posts.length > 0 && (
                        <p className="text-center text-sm text-muted-foreground py-4">
                            You&apos;ve reached the end of the feed
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
