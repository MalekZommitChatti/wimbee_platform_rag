"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Hash,
    Loader2,
    AlertCircle,
    FileX,
    Lightbulb,
    Copy,
    Check,
    Trash2,
} from "lucide-react";
import { promptsService, Prompt } from "@/services/PromptsService";
import { HashtagText } from "@/components/hashtags/HashtagText";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";
import { useAuth } from "@/contexts/AuthContext";

export default function HashtagPromptsPage() {
    const params = useParams();
    const router = useRouter();
    const { currentUser } = useAuth();

    const rawTag = Array.isArray(params.tag) ? params.tag[0] : params.tag ?? "";
    const tag = decodeURIComponent(rawTag);
    const displayTag = `#${tag}`;

    const [prompts, setPrompts] = useState<Prompt[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [promptToDelete, setPromptToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [feedback, setFeedback] = useState<{ message: string; variant?: "success" | "error" } | null>(null);

    const loadPrompts = useCallback(async () => {
        try {
            const result = await promptsService.getPromptsByHashtag(tag);
            setPrompts(result);
        } catch (err: any) {
            console.error("Failed to load hashtag prompts:", err);
            setError(err?.message ?? "Failed to load prompts.");
        }
    }, [tag]);

    useEffect(() => {
        setIsLoading(true);
        setError(null);
        setPrompts([]);
        loadPrompts().finally(() => setIsLoading(false));
    }, [tag, loadPrompts]);

    const copyToClipboard = (content: string, id: string) => {
        navigator.clipboard.writeText(content);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleDeletePrompt = async () => {
        if (!promptToDelete) return;

        setIsDeleting(true);
        try {
            const success = await promptsService.deletePrompt(promptToDelete);
            if (success) {
                setPrompts((prev) => prev.filter((p) => p.id !== promptToDelete));
                setFeedback({ message: "Prompt deleted successfully.", variant: "success" });
            } else {
                setFeedback({ message: "Failed to delete prompt.", variant: "error" });
            }
        } catch (err: any) {
            console.error("Failed to delete prompt:", err);
            setFeedback({ message: err?.message || "Failed to delete prompt.", variant: "error" });
        } finally {
            setIsDeleting(false);
            setPromptToDelete(null);
        }
    };

    const canDeletePrompt = (prompt: Prompt) => {
        if (!currentUser) return false;
        const isOwner = prompt.authorId === currentUser.id;
        const isAdmin = currentUser.role === "admin";
        const isTopManagement = currentUser.category === "Top Management";
        return isOwner || isAdmin || isTopManagement;
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            {feedback && (
                <FeedbackMessage
                    message={feedback.message}
                    variant={feedback.variant}
                    onDismiss={() => setFeedback(null)}
                />
            )}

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
                            {displayTag}{" "}
                            <span className="text-muted-foreground font-normal text-lg">
                                — Prompts
                            </span>
                        </h1>
                    </div>
                    <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                        Useful prompts tagged with{" "}
                        <span className="font-semibold text-violet-600 dark:text-violet-400">
                            {displayTag}
                        </span>
                    </p>
                </div>
            </div>

            {/* Loading skeleton state */}
            {isLoading && (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div
                            key={i}
                            className="flex flex-col rounded-2xl border border-border bg-card p-6 animate-pulse space-y-4"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="h-9 w-9 rounded-lg bg-secondary" />
                                    <div className="space-y-1.5">
                                        <div className="h-4 w-28 rounded bg-secondary" />
                                        <div className="h-3 w-16 rounded bg-secondary/70" />
                                    </div>
                                </div>
                                <div className="h-8 w-8 rounded-lg bg-secondary" />
                            </div>
                            <div className="h-20 rounded-xl bg-secondary/40" />
                            <div className="flex gap-2">
                                <div className="h-5 w-14 rounded-full bg-secondary" />
                                <div className="h-5 w-16 rounded-full bg-secondary" />
                            </div>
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
                            loadPrompts().finally(() => setIsLoading(false));
                        }}
                        className="mt-2 text-xs font-semibold text-primary hover:underline"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Empty state */}
            {!isLoading && !error && prompts.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card p-12 sm:p-16 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/10">
                        <FileX className="h-8 w-8 text-violet-500" />
                    </div>
                    <div>
                        <p className="text-lg font-semibold text-foreground">
                            No prompts found
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground max-w-sm">
                            No prompts are tagged with{" "}
                            <span className="font-semibold text-violet-600 dark:text-violet-400">
                                {displayTag}
                            </span>{" "}
                            yet.
                        </p>
                    </div>
                    <Link
                        href="/prompts"
                        className="rounded-xl bg-gradient-to-r from-primary to-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-lg transition-all hover:shadow-xl"
                    >
                        Browse all prompts
                    </Link>
                </div>
            )}

            {/* Prompts grid */}
            {!isLoading && !error && prompts.length > 0 && (
                <>
                    <p className="text-xs text-muted-foreground px-1">
                        {prompts.length} prompt{prompts.length !== 1 ? "s" : ""} found
                    </p>
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {prompts.map((prompt) => {
                            const canDelete = canDeletePrompt(prompt);

                            return (
                                <div
                                    key={prompt.id}
                                    className="group relative flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:shadow-lg hover:shadow-primary/5"
                                >
                                    <div className="mb-4 flex items-start justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                                <Lightbulb className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-semibold text-foreground leading-tight">
                                                    {prompt.title}
                                                </h3>
                                                <span className="text-xs text-muted-foreground">
                                                    {prompt.category}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={() =>
                                                    copyToClipboard(prompt.content, prompt.id)
                                                }
                                                className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                                                title="Copy to clipboard"
                                            >
                                                {copiedId === prompt.id ? (
                                                    <Check className="h-4 w-4 text-green-500" />
                                                ) : (
                                                    <Copy className="h-4 w-4" />
                                                )}
                                            </button>
                                            {canDelete && (
                                                <button
                                                    onClick={() => setPromptToDelete(prompt.id)}
                                                    className="rounded-lg p-2 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                                                    title="Delete prompt (Authorized)"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mb-4 flex-1 rounded-xl bg-secondary/30 p-3">
                                        <p className="text-sm text-muted-foreground line-clamp-4 font-mono">
                                            <HashtagText
                                                text={prompt.content}
                                                hashtagContext="prompt"
                                            />
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        {prompt.tags.map((t, index) => (
                                            <Link
                                                key={index}
                                                href={`/prompts/hashtags/${encodeURIComponent(t)}`}
                                                className="rounded-full bg-violet-500/10 px-2 py-1 text-xs font-medium text-violet-600 dark:text-violet-400 transition-colors hover:bg-violet-500/20"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                #{t}
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Delete Confirmation Modal */}
            <ConfirmationDialog
                open={Boolean(promptToDelete)}
                title="Delete Useful Prompt"
                message="Are you sure you want to delete this prompt? This action cannot be undone."
                confirmLabel="Delete Prompt"
                isLoading={isDeleting}
                onConfirm={handleDeletePrompt}
                onCancel={() => setPromptToDelete(null)}
            />
        </div>
    );
}
