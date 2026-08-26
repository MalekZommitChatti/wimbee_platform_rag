"use client";

import { useState, useEffect } from "react";
import { Plus, Copy, Trash2, Search, Lightbulb, X, Check, Send } from "lucide-react";
import { promptsService, Prompt } from "@/services/PromptsService";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";
import { useAuth } from "@/contexts/AuthContext";

export default function PromptsClient() {
    const { currentUser } = useAuth();
    const [prompts, setPrompts] = useState<Prompt[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [visibleCount, setVisibleCount] = useState(8);
    const PAGE_SIZE = 8;
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [promptToDelete, setPromptToDelete] = useState<string | null>(null);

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
        const loadedPrompts = await promptsService.getAllPrompts();
        setPrompts(loadedPrompts);
    };

    const handleAddPrompt = async () => {
        if (!newPrompt.title || !newPrompt.content) {
            setFeedback("Please fill in title and content.");
            return;
        }

        await promptsService.createPrompt({
            title: newPrompt.title,
            content: newPrompt.content,
            category: newPrompt.category,
            tags: newPrompt.tags.split(",").map(tag => tag.trim()).filter(tag => tag),
        });

        await loadPrompts();
        setIsAddModalOpen(false);
        setNewPrompt({
            title: "",
            content: "",
            category: "General",
            tags: "",
        });
    };

    const handleDeletePrompt = async (id: string) => {
        const success = await promptsService.deletePrompt(id);
        if (success) {
            await loadPrompts();
        } else {
            setFeedback("Failed to delete prompt.");
        }
        setPromptToDelete(null);
    };

    const copyToClipboard = (content: string, id: string) => {
        navigator.clipboard.writeText(content);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const filteredPrompts = prompts.filter(prompt =>
        prompt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        prompt.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        prompt.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // displayed prompts respect visibleCount (load more)
    const displayedPrompts = filteredPrompts.slice(0, visibleCount);

    useEffect(() => {
        // reset visibleCount when search changes
        setVisibleCount(PAGE_SIZE);
    }, [searchQuery]);

    return (
        <div className="px-6 py-8 space-y-8 max-w-6xl mx-auto">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Useful Prompts</h1>
                    <p className="mt-2 text-muted-foreground">Curated collection of AI prompts to boost your productivity.</p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 hover:shadow-primary/40 active:scale-95"
                >
                    <Plus className="h-4 w-4" />
                    Add Prompt
                </button>
            </div>

            {/* Search Bar */}
            <div className="relative max-w-md">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <Search className="h-4 w-4 text-muted-foreground" />
                </div>
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="block w-full rounded-xl border border-border bg-card py-2 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-primary/20"
                    placeholder="Search prompts..."
                />
            </div>

            {/* Prompts Grid */}
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {displayedPrompts.map((prompt) => (
                    <div key={prompt.id} className="group relative flex flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:shadow-lg hover:shadow-primary/5">
                        <div className="mb-4 flex items-start justify-between">
                            <div className="flex items-center gap-2">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                    <Lightbulb className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-foreground">{prompt.title}</h3>
                                    <span className="text-xs text-muted-foreground">{prompt.category}</span>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                {currentUser?.id && prompt.authorId === currentUser.id && (
                                    <button
                                        onClick={() => setPromptToDelete(prompt.id)}
                                        className="rounded-lg p-2 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                                        title="Delete prompt"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                )}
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
                            </div>
                        </div>

                        <div className="mb-4 flex-1 rounded-xl bg-secondary/30 p-3">
                            <p className="text-sm text-muted-foreground line-clamp-4 font-mono">{prompt.content}</p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {prompt.tags.map((tag, index) => (
                                <span key={index} className="rounded-full bg-secondary px-2 py-1 text-xs text-muted-foreground">
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {filteredPrompts.length > displayedPrompts.length && (
                <div className="flex justify-center mt-6">
                    <button
                        onClick={() => setVisibleCount((c) => Math.min(filteredPrompts.length, c + PAGE_SIZE))}
                        className="rounded-xl bg-secondary px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary/70"
                    >
                        Load more
                    </button>
                </div>
            )}

            {/* Delete confirmation */}
            {promptToDelete && (
                <ConfirmationDialog
                    open={Boolean(promptToDelete)}
                    title="Delete prompt"
                    message="Are you sure you want to delete this prompt?"
                    onConfirm={() => handleDeletePrompt(promptToDelete)}
                    onCancel={() => setPromptToDelete(null)}
                />
            )}

            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setIsAddModalOpen(false)} />
                    <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-card p-6">
                        <h3 className="text-lg font-semibold mb-4">Create Prompt</h3>
                        <div className="grid gap-2">
                            <input className="rounded-xl border border-border bg-transparent px-3 py-2" placeholder="Title" value={newPrompt.title} onChange={(e) => setNewPrompt(s => ({ ...s, title: e.target.value }))} />
                            <textarea className="rounded-xl border border-border bg-transparent px-3 py-2" placeholder="Content" value={newPrompt.content} onChange={(e) => setNewPrompt(s => ({ ...s, content: e.target.value }))} />
                            <input className="rounded-xl border border-border bg-transparent px-3 py-2" placeholder="Category" value={newPrompt.category} onChange={(e) => setNewPrompt(s => ({ ...s, category: e.target.value }))} />
                            <input className="rounded-xl border border-border bg-transparent px-3 py-2" placeholder="Tags (comma separated)" value={newPrompt.tags} onChange={(e) => setNewPrompt(s => ({ ...s, tags: e.target.value }))} />
                            <div className="flex justify-end gap-2 mt-3">
                                <button onClick={() => setIsAddModalOpen(false)} className="rounded-xl px-4 py-2">Cancel</button>
                                <button onClick={handleAddPrompt} className="rounded-xl bg-primary px-4 py-2 text-white">Create</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {feedback && <FeedbackMessage message={feedback} onDismiss={() => setFeedback(null)} />}
        </div>
    );
}