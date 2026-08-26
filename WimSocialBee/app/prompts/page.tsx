"use client";

import { useState, useEffect, useMemo } from "react";
import {
    Plus,
    Copy,
    Trash2,
    Search,
    Lightbulb,
    X,
    Check,
    Loader2,
    Sparkles,
    Filter,
    Layers,
} from "lucide-react";
import { promptsService, Prompt } from "@/services/PromptsService";
import { HashtagText } from "@/components/hashtags/HashtagText";
import { PromptsChart } from "@/components/prompts/PromptsChart";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";

export default function PromptsPage() {
    const { currentUser, status } = useAuth();
    const [prompts, setPrompts] = useState<Prompt[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [promptToDelete, setPromptToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [feedback, setFeedback] = useState<{ message: string; variant?: "success" | "error" } | null>(null);

    // Form state
    const [newPrompt, setNewPrompt] = useState({
        title: "",
        content: "",
        category: "General",
        tags: "",
    });

    useEffect(() => {
        loadPrompts();
    }, []);

    const loadPrompts = async () => {
        setIsLoading(true);
        try {
            const loadedPrompts = await promptsService.getAllPrompts();
            setPrompts(loadedPrompts);
        } catch (err: any) {
            console.error("Failed to load prompts:", err);
            setFeedback({ message: err?.message || "Failed to load prompts.", variant: "error" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddPrompt = async () => {
        if (!newPrompt.title.trim() || !newPrompt.content.trim()) {
            setFeedback({ message: "Please fill in title and content.", variant: "error" });
            return;
        }

        setIsSubmitting(true);
        try {
            await promptsService.createPrompt({
                title: newPrompt.title.trim(),
                content: newPrompt.content.trim(),
                category: newPrompt.category.trim() || "General",
                tags: newPrompt.tags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter((tag) => tag.length > 0),
            });

            await loadPrompts();
            setIsAddModalOpen(false);
            setNewPrompt({
                title: "",
                content: "",
                category: "General",
                tags: "",
            });
            setFeedback({ message: "Prompt created successfully!", variant: "success" });
        } catch (err: any) {
            console.error("Failed to create prompt:", err);
            setFeedback({ message: err?.message || "Failed to create prompt.", variant: "error" });
        } finally {
            setIsSubmitting(false);
        }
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

    const copyToClipboard = (content: string, id: string) => {
        navigator.clipboard.writeText(content);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Check if current user can delete a specific prompt
    const canDeletePrompt = (prompt: Prompt) => {
        if (!currentUser) return false;
        const isOwner = prompt.authorId === currentUser.id;
        const isAdmin = currentUser.role === "admin";
        const isTopManagement = currentUser.category === "Top Management";
        return isOwner || isAdmin || isTopManagement;
    };

    const filteredPrompts = useMemo(() => {
        return prompts.filter((prompt) => {
            const matchesCategory = selectedCategory
                ? prompt.category?.toLowerCase() === selectedCategory.toLowerCase()
                : true;

            const q = searchQuery.toLowerCase();
            const matchesSearch = !q
                ? true
                : prompt.title.toLowerCase().includes(q) ||
                  prompt.content.toLowerCase().includes(q) ||
                  prompt.tags.some((tag) => tag.toLowerCase().includes(q));

            return matchesCategory && matchesSearch;
        });
    }, [prompts, selectedCategory, searchQuery]);

    // Categories list for filter chips
    const allCategories = useMemo(() => {
        const set = new Set<string>();
        prompts.forEach((p) => {
            if (p.category) set.add(p.category);
        });
        return Array.from(set);
    }, [prompts]);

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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                        <Sparkles className="h-7 w-7 text-primary" />
                        Useful Prompts
                    </h1>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                        Curated collection of AI prompts to boost your productivity.
                    </p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30 active:scale-95 self-start sm:self-auto"
                >
                    <Plus className="h-4 w-4" />
                    Add Prompt
                </button>
            </div>

            {/* Prompt Chart / Analytics */}
            {!isLoading && prompts.length > 0 && (
                <PromptsChart
                    prompts={prompts}
                    selectedCategory={selectedCategory}
                    onSelectCategory={(cat) => setSelectedCategory(cat)}
                />
            )}

            {/* Controls: Search & Category Chips */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                            <Search className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="block w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                            placeholder="Search prompts by title, content or tags..."
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery("")}
                                className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    {selectedCategory && (
                        <button
                            onClick={() => setSelectedCategory(null)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors self-start"
                        >
                            <span>Filter: {selectedCategory}</span>
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                {/* Category quick filters */}
                {allCategories.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                        <button
                            onClick={() => setSelectedCategory(null)}
                            className={`shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                                selectedCategory === null
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                            }`}
                        >
                            All Categories ({prompts.length})
                        </button>
                        {allCategories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                                className={`shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                                    selectedCategory === cat
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Loading State */}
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

            {/* Empty State */}
            {!isLoading && filteredPrompts.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
                    <div className="rounded-full bg-secondary p-4">
                        <Lightbulb className="h-8 w-8 text-muted-foreground opacity-50" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                        No prompts found
                    </h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                        {searchQuery || selectedCategory
                            ? "Try adjusting your search query or category filter."
                            : "Get started by adding your first useful prompt."}
                    </p>
                    {(searchQuery || selectedCategory) && (
                        <button
                            onClick={() => {
                                setSearchQuery("");
                                setSelectedCategory(null);
                            }}
                            className="mt-2 text-xs font-semibold text-primary hover:underline"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            )}

            {/* Prompts Grid */}
            {!isLoading && filteredPrompts.length > 0 && (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {filteredPrompts.map((prompt) => {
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
                                            onClick={() => copyToClipboard(prompt.content, prompt.id)}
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
                                    {prompt.tags.map((tag, index) => (
                                        <Link
                                            key={index}
                                            href={`/prompts/hashtags/${encodeURIComponent(tag)}`}
                                            className="rounded-full bg-violet-500/10 px-2 py-1 text-xs font-medium text-violet-600 dark:text-violet-400 transition-colors hover:bg-violet-500/20"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            #{tag}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add Prompt Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-foreground">Add New Prompt</h2>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Title</label>
                                <input
                                    type="text"
                                    value={newPrompt.title}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, title: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    placeholder="e.g., Email Rewrite"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Category</label>
                                <select
                                    value={newPrompt.category}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, category: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="General">General</option>
                                    <option value="Communication">Communication</option>
                                    <option value="Productivity">Productivity</option>
                                    <option value="Development">Development</option>
                                    <option value="Marketing">Marketing</option>
                                    <option value="Creative">Creative</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Content</label>
                                <textarea
                                    value={newPrompt.content}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, content: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    rows={5}
                                    placeholder="Enter the prompt text... (use #hashtags if desired)"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Tags (comma separated)</label>
                                <input
                                    type="text"
                                    value={newPrompt.tags}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, tags: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    placeholder="e.g., email, writing, business"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => setIsAddModalOpen(false)}
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSubmitting || !newPrompt.title.trim() || !newPrompt.content.trim()}
                                onClick={handleAddPrompt}
                                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Creating...</span>
                                    </>
                                ) : (
                                    "Add Prompt"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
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
