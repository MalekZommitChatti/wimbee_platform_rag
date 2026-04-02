"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Bot, FileText, Mic, Image as ImageIcon, Code, Sparkles, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toolsService } from "@/services/ToolsService";
import { AITool } from "@/types/types";

export function ToolsDashboard() {
    const { isAdmin } = useAuth();
    const [tools, setTools] = useState<AITool[]>([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newTool, setNewTool] = useState({
        id: "",
        name: "",
        description: "",
        color: "bg-blue-500",
        href: "",
    });

    useEffect(() => {
        loadTools();
    }, []);

    const loadTools = async () => {
        const loadedTools = await toolsService.getAllTools();
        setTools(loadedTools);
    };

    const handleAddTool = async () => {
        if (!newTool.id || !newTool.name || !newTool.description || !newTool.href) {
            alert("Please fill in all fields");
            return;
        }

        let href = newTool.href;
        if (!href.startsWith("/") && !href.startsWith("http")) {
            href = `https://${href}`;
        }

        await toolsService.createTool({
            ...newTool,
            href,
            iconName: newTool.id, // Use id as icon name by default
        });
        await loadTools();
        setIsAddModalOpen(false);
        setNewTool({
            id: "",
            name: "",
            description: "",
            color: "bg-blue-500",
            href: "",
        });
    };

    const handleDeleteTool = async (id: string) => {
        if (confirm("Are you sure you want to delete this tool?")) {
            const success = await toolsService.deleteTool(id);
            if (success) {
                await loadTools();
            }
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-center sm:text-left flex-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground lg:text-4xl">AI Productivity Hub</h1>
                    <p className="mt-2 sm:mt-4 text-base sm:text-lg text-muted-foreground">
                        Supercharge your workflow with our suite of intelligent tools.
                    </p>
                </div>
                {isAdmin() && (
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30 w-full sm:w-auto"
                    >
                        <Plus className="h-4 w-4" />
                        Add Tool
                    </button>
                )}
            </div>

            <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {tools.map((tool) => {
                    const isExternal = tool.href.startsWith("http");
                    const ToolContent = (
                        <>
                            <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl ${tool.color} text-white shadow-lg opacity-90 transition-opacity group-hover:opacity-100`}>
                                <tool.icon className="h-6 w-6" />
                            </div>
                            <h3 className="mb-2 text-xl font-semibold text-foreground group-hover:text-primary transition-colors">
                                {tool.name}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                {tool.description}
                            </p>
                            <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-gradient-to-br from-primary/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                        </>
                    );

                    return (
                        <div
                            key={tool.id}
                            className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:shadow-lg hover:shadow-primary/5"
                        >
                            {isExternal ? (
                                <a href={tool.href} target="_blank" rel="noopener noreferrer" className="block">
                                    {ToolContent}
                                </a>
                            ) : (
                                <Link href={tool.href} className="block">
                                    {ToolContent}
                                </Link>
                            )}
                            {isAdmin() && (
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        handleDeleteTool(tool.id);
                                    }}
                                    className="absolute right-3 top-3 rounded-lg bg-red-500/10 p-2 text-red-600 opacity-0 transition-all hover:bg-red-500/20 group-hover:opacity-100"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Add Tool Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-2xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-foreground">Add New AI Tool</h2>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Tool ID</label>
                                <input
                                    type="text"
                                    value={newTool.id}
                                    onChange={(e) => setNewTool({ ...newTool, id: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g., translator"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Tool Name</label>
                                <input
                                    type="text"
                                    value={newTool.name}
                                    onChange={(e) => setNewTool({ ...newTool, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g., Language Translator"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Description</label>
                                <textarea
                                    value={newTool.description}
                                    onChange={(e) => setNewTool({ ...newTool, description: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    rows={3}
                                    placeholder="Brief description of the tool..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Color</label>
                                <select
                                    value={newTool.color}
                                    onChange={(e) => setNewTool({ ...newTool, color: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                >
                                    <option value="bg-blue-500">Blue</option>
                                    <option value="bg-purple-500">Purple</option>
                                    <option value="bg-green-500">Green</option>
                                    <option value="bg-pink-500">Pink</option>
                                    <option value="bg-orange-500">Orange</option>
                                    <option value="bg-yellow-500">Yellow</option>
                                    <option value="bg-red-500">Red</option>
                                    <option value="bg-indigo-500">Indigo</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Route Path</label>
                                <input
                                    type="text"
                                    value={newTool.href}
                                    onChange={(e) => setNewTool({ ...newTool, href: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g., /ai-tools/translator"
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
                                onClick={handleAddTool}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                            >
                                Add Tool
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
