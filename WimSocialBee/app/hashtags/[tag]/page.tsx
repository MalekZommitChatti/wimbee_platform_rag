"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Hash, Loader2, AlertCircle, FileX } from "lucide-react";
import { postService, POSTS_PAGE_SIZE } from "@/services/PostService";
import { PostCard } from "@/components/feed/PostCard";
import { Post } from "@/types/types";

export default function HashtagPostsPage() {
    const params = useParams();
    const router = useRouter();

    // Decode the tag from the URL (could be URL-encoded)
    const rawTag = Array.isArray(params.tag) ? params.tag[0] : params.tag ?? "";
    const tag = decodeURIComponent(rawTag);
    const displayTag = `#${tag}`;

    const [posts, setPosts] = useState<Post[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [offset, setOffset] = useState(0);

    const loadPosts = useCallback(
        async (currentOffset: number, append: boolean) => {
            try {
                const result = await postService.getPostsByHashtag(
                    tag,
                    currentOffset,
                    POSTS_PAGE_SIZE
                );
                setPosts((prev) =>
                    append ? [...prev, ...result.posts] : result.posts
                );
                setHasMore(result.hasMore);
                setOffset(currentOffset + result.posts.length);
            } catch (err: any) {
                console.error("Failed to load hashtag posts:", err);
                setError(err?.message ?? "Failed to load posts.");
            }
        },
        [tag]
    );

    useEffect(() => {
        setIsLoading(true);
        setError(null);
        setPosts([]);
        setOffset(0);
        loadPosts(0, false).finally(() => setIsLoading(false));
    }, [tag, loadPosts]);

    const handleLoadMore = async () => {
        if (isLoadingMore) return;
        setIsLoadingMore(true);
        await loadPosts(offset, true);
        setIsLoadingMore(false);
    };

    const handleDelete = (id: string) => {
        setPosts((prev) => prev.filter((p) => p.id !== id));
    };

    const handleUpdate = (id: string, content: string) => {
        setPosts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, content } : p))
        );
    };

    return (
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => router.back()}
                    className="flex items-center justify-center h-10 w-10 rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground shrink-0 shadow-sm"
                    title="Go back"
                >
                    <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 shrink-0">
                            <Hash className="h-4 w-4" />
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground truncate">
                            {displayTag}
                        </h1>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                        Posts tagged with{" "}
                        <span className="font-semibold text-violet-600 dark:text-violet-400">
                            {displayTag}
                        </span>
                    </p>
                </div>
            </div>

            {/* Loading skeleton state */}
            {isLoading && (
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="rounded-2xl border border-border bg-card p-5 animate-pulse space-y-3"
                        >
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-secondary" />
                                <div className="space-y-1.5 flex-1">
                                    <div className="h-4 w-32 rounded bg-secondary" />
                                    <div className="h-3 w-20 rounded bg-secondary/70" />
                                </div>
                            </div>
                            <div className="h-16 rounded-xl bg-secondary/40" />
                            <div className="h-6 w-24 rounded bg-secondary/50" />
                        </div>
                    ))}
                </div>
            )}

            {/* Error state */}
            {!isLoading && error && (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
                    <AlertCircle className="h-10 w-10 text-red-500" />
                    <p className="font-semibold text-foreground">
                        Something went wrong
                    </p>
                    <p className="text-sm text-muted-foreground">{error}</p>
                    <button
                        onClick={() => {
                            setIsLoading(true);
                            setError(null);
                            loadPosts(0, false).finally(() => setIsLoading(false));
                        }}
                        className="mt-2 text-xs font-semibold text-primary hover:underline"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Empty state */}
            {!isLoading && !error && posts.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card p-12 sm:p-16 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/10">
                        <FileX className="h-8 w-8 text-violet-500" />
                    </div>
                    <div>
                        <p className="text-lg font-semibold text-foreground">
                            No posts found
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground max-w-sm">
                            No posts are tagged with{" "}
                            <span className="font-semibold text-violet-600 dark:text-violet-400">
                                {displayTag}
                            </span>{" "}
                            yet.
                        </p>
                    </div>
                    <Link
                        href="/"
                        className="rounded-xl bg-gradient-to-r from-primary to-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-lg transition-all hover:shadow-xl"
                    >
                        Back to feed
                    </Link>
                </div>
            )}

            {/* Posts feed */}
            {!isLoading && !error && posts.length > 0 && (
                <div className="space-y-4">
                    <p className="text-xs text-muted-foreground px-1">
                        {posts.length} post{posts.length !== 1 ? "s" : ""}{" "}
                        {hasMore ? "(showing first batch)" : "found"}
                    </p>
                    {posts.map((post: any) => (
                        <PostCard
                            key={post.id}
                            id={post.id}
                            author={post.author}
                            content={post.content}
                            timestamp={post.timestamp}
                            likes={post.likes}
                            hasLiked={post.hasLiked}
                            comments={post.comments}
                            image={post.image}
                            gifUrl={post.gifUrl}
                            onDelete={handleDelete}
                            onUpdate={handleUpdate}
                        />
                    ))}

                    {hasMore && (
                        <div className="flex justify-center pt-2">
                            <button
                                onClick={handleLoadMore}
                                disabled={isLoadingMore}
                                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-all hover:bg-secondary disabled:opacity-50 shadow-sm"
                            >
                                {isLoadingMore ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Loading more...</span>
                                    </>
                                ) : (
                                    "Load more posts"
                                )}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
