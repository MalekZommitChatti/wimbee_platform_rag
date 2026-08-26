"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { postService, COMMENTS_PAGE_SIZE, CommentItem } from "@/services/PostService";

function mergeComments(existing: CommentItem[], incoming: CommentItem[]): CommentItem[] {
    if (incoming.length === 0) return existing;
    const seen = new Set(existing.map((c) => String(c.id)));
    const unique = incoming.filter((c) => !seen.has(String(c.id)));
    return unique.length === 0 ? existing : [...existing, ...unique];
}

interface UseCommentsPaginationOptions {
    enabled?: boolean;
    initialComments?: CommentItem[];
    initialHasMore?: boolean;
}

export function useCommentsPagination(postId: string, options: UseCommentsPaginationOptions = {}) {
    const { enabled = true, initialComments, initialHasMore } = options;
    const hasInitialData = initialComments !== undefined;

    const [comments, setComments] = useState<CommentItem[]>(initialComments ?? []);
    const [hasMore, setHasMore] = useState(initialHasMore ?? !hasInitialData);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    const offsetRef = useRef(initialComments?.length ?? 0);
    const isFetchingRef = useRef(false);
    const hasMoreRef = useRef(initialHasMore ?? !hasInitialData);
    const hasLoadedRef = useRef(hasInitialData);

    useEffect(() => {
        setComments(initialComments ?? []);
        offsetRef.current = initialComments?.length ?? 0;
        hasMoreRef.current = initialHasMore ?? !hasInitialData;
        setHasMore(initialHasMore ?? !hasInitialData);
        hasLoadedRef.current = hasInitialData;
    }, [postId, initialComments, initialHasMore, hasInitialData]);

    const fetchComments = useCallback(async (reset = false) => {
        if (isFetchingRef.current) return;
        if (!reset && !hasMoreRef.current) return;

        isFetchingRef.current = true;

        if (reset) {
            offsetRef.current = 0;
            hasMoreRef.current = true;
            setHasMore(true);
            setIsLoading(true);
        } else {
            setIsLoadingMore(true);
        }

        try {
            const { comments: fetchedComments, hasMore: more } = await postService.getCommentsPage(
                postId,
                offsetRef.current,
                COMMENTS_PAGE_SIZE
            );

            offsetRef.current += fetchedComments.length;
            hasMoreRef.current = more;
            setHasMore(more);
            setComments((prev) => (reset ? fetchedComments : mergeComments(prev, fetchedComments)));
        } catch (error) {
            console.error("Failed to load comments:", error);
        } finally {
            isFetchingRef.current = false;
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, [postId]);

    useEffect(() => {
        if (!enabled || hasLoadedRef.current) return;
        hasLoadedRef.current = true;
        void fetchComments(true);
    }, [enabled, fetchComments]);

    const loadMore = useCallback(() => {
        void fetchComments(false);
    }, [fetchComments]);

    const appendComment = useCallback((comment: CommentItem) => {
        setComments((prev) => mergeComments(prev, [comment]));
        offsetRef.current += 1;
    }, []);

    const removeComment = useCallback((commentId: string) => {
        setComments((prev) => prev.filter((c) => String(c.id) !== commentId));
        offsetRef.current = Math.max(0, offsetRef.current - 1);
    }, []);

    return {
        comments,
        hasMore,
        isLoading,
        isLoadingMore,
        loadMore,
        appendComment,
        removeComment,
    };
}
