"use client";

import { useState, useEffect } from "react";
import { Plus, Copy, Trash2, Search, Lightbulb, X, Check } from "lucide-react";
import { promptsService, Prompt } from "@/services/PromptsService";

export default function PromptsPage() {
    const [prompts, setPrompts] = useState<Prompt[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);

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
            alert("Please fill in title and content");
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
        if (confirm("Are you sure you want to delete this prompt?")) {
            const success = await promptsService.deletePrompt(id);
            if (success) {
                await loadPrompts();
            }
        }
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

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Useful Prompts</h1>
                    <p className="mt-2 text-muted-foreground">Curated collection of AI prompts to boost your productivity.</p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30"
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
                {filteredPrompts.map((prompt) => (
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
                                <button
                                    onClick={() => handleDeletePrompt(prompt.id)}
                                    className="rounded-lg p-2 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                                    title="Delete prompt"
                                >
                                    <Trash2 className="h-4 w-4" />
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

            {/* Add Prompt Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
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
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g., Email Rewrite"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Category</label>
                                <select
                                    value={newPrompt.category}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, category: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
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
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground font-mono text-sm"
                                    rows={5}
                                    placeholder="Enter the prompt text..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Tags (comma separated)</label>
                                <input
                                    type="text"
                                    value={newPrompt.tags}
                                    onChange={(e) => setNewPrompt({ ...newPrompt, tags: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g., email, writing, business"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddPrompt}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                            >
                                Add Prompt
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
