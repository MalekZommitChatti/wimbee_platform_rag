"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Plus, Trash2, X, ExternalLink, Monitor, Download, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toolsService } from "@/services/ToolsService";
import { AITool, AIToolType } from "@/types/types";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";

const inferToolType = (tool: Partial<AITool>): AIToolType => {
    const type = String(tool.type || "").toLowerCase();
    if (type === "both" || type === "web" || type === "desktop") return type as AIToolType;
    if (tool.webUrl && tool.launchUrl) return "both";
    if (tool.launchUrl || tool.downloadUrl) return "desktop";
    return "web";
};

const normalizeToolUrl = (value: string, type: AIToolType) => {
    const trimmed = value.trim();
    if (!trimmed) return "";

    if (trimmed.startsWith("/")) return trimmed;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
    if ((type === "desktop" || type === "both") && !/^https?:\/\//i.test(trimmed)) {
        return `https://${trimmed}`;
    }
    if (type === "web" && !/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
        return `https://${trimmed}`;
    }
    return trimmed;
};

const getToolWebUrl = (tool: Partial<AITool>) => tool.webUrl?.trim() || tool.href?.trim() || "";
const getToolLaunchUrl = (tool: Partial<AITool>) => tool.launchUrl?.trim() || "";
const getToolDownloadUrl = (tool: Partial<AITool>) => tool.downloadUrl?.trim() || "";

type FilterValue = "all" | "web" | "desktop";

// "both" tools show up under Web and under Desktop — there's still no
// separate "Both" tab, they just qualify for both of the other two.
const matchesFilter = (tool: AITool, filter: FilterValue) => {
    const type = inferToolType(tool);
    if (filter === "all") return true;
    if (filter === "web") return type === "web" || type === "both";
    if (filter === "desktop") return type === "desktop" || type === "both";
    return false;
};

export function ToolsDashboard() {
    const router = useRouter();
    const { isAdmin } = useAuth();
    const [tools, setTools] = useState<AITool[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filter, setFilter] = useState<FilterValue>("all");
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [toolToDelete, setToolToDelete] = useState<string | null>(null);
    const [desktopTool, setDesktopTool] = useState<AITool | null>(null);
    const [desktopActionText, setDesktopActionText] = useState<string>("");
    const [showDidntOpen, setShowDidntOpen] = useState(false);

    const [newTool, setNewTool] = useState({
        id: "",
        name: "",
        description: "",
        color: "bg-blue-500",
        type: "web" as AIToolType,
        href: "",
        webUrl: "",
        launchUrl: "",
        downloadUrl: "",
    });

    useEffect(() => {
        loadTools();
    }, []);

    const loadTools = async () => {
        setIsLoading(true);
        try {
            const loadedTools = await toolsService.getAllTools();
            setTools(loadedTools);
        } finally {
            setIsLoading(false);
        }
    };

    const openDesktopModal = (tool: AITool) => {
        setDesktopTool(tool);
        setDesktopActionText("");
        setShowDidntOpen(false);
    };

    const openWebTool = (tool: AITool) => {
        const webUrl = getToolWebUrl(tool);
        if (!webUrl) return;

        if (webUrl.startsWith("/")) {
            router.push(webUrl);
            return;
        }

        window.open(webUrl, "_blank", "noopener,noreferrer");
    };

    const openDownloadPage = (tool: AITool) => {
        const downloadUrl = getToolDownloadUrl(tool);
        if (!downloadUrl) return;
        window.open(downloadUrl, "_blank", "noopener,noreferrer");
    };

    // Default click action for the whole card: desktop-only tools open the
    // launch modal, everything else (web, or the "both" combo card) jumps
    // straight to the web app.
    const handleCardClick = (tool: AITool, type: AIToolType) => {
        if (type === "desktop") {
            openDesktopModal(tool);
            return;
        }
        openWebTool(tool);
    };

    const handleDesktopOpen = () => {
        if (!desktopTool) return;

        const launchHref = getToolLaunchUrl(desktopTool);
        const downloadHref = desktopTool.downloadUrl?.trim();

        if (!launchHref) {
            setDesktopActionText(`No launch URL configured for ${desktopTool.name}. Edit this tool and add its custom protocol link.`);
            setShowDidntOpen(Boolean(downloadHref));
            return;
        }

        setDesktopActionText(`Opening ${desktopTool.name}...`);
        setShowDidntOpen(false);

        let sawResponse = false;

        const onBlur = () => {
            sawResponse = true;
        };

        const onVisibilityChange = () => {
            if (document.hidden) {
                sawResponse = true;
            }
        };

        window.addEventListener("blur", onBlur);
        document.addEventListener("visibilitychange", onVisibilityChange);

        window.location.href = launchHref;

        window.setTimeout(() => {
            window.removeEventListener("blur", onBlur);
            document.removeEventListener("visibilitychange", onVisibilityChange);

            if (sawResponse) {
                setDesktopActionText(`${desktopTool.name} responded — check for the app or a confirmation dialog.`);
                return;
            }

            if (downloadHref) {
                setDesktopActionText(`${desktopTool.name} doesn't seem to be installed. Redirecting to the download page...`);
                window.location.href = downloadHref;
            } else {
                setDesktopActionText(`Could not open ${desktopTool.name} automatically. Please install it and try again.`);
            }
        }, 1000);
    };

    const handleAddTool = async () => {
        if (!newTool.id.trim() || !newTool.name.trim() || !newTool.description.trim()) {
            setFeedback("Please fill in all required fields.");
            return;
        }

        if (newTool.type === "web" && !newTool.webUrl.trim()) {
            setFeedback("Please add a Web URL for this web tool.");
            return;
        }

        if (newTool.type === "desktop" && !newTool.launchUrl.trim()) {
            setFeedback("Please add a Launch URL for this desktop tool.");
            return;
        }

        if (newTool.type === "both") {
            if (!newTool.webUrl.trim()) {
                setFeedback("Please add a Web URL for this tool.");
                return;
            }
            if (!newTool.launchUrl.trim()) {
                setFeedback("Please add a Launch URL for this tool.");
                return;
            }
        }

        const webUrl = newTool.type === "web" || newTool.type === "both"
            ? normalizeToolUrl(newTool.webUrl || newTool.href, "web")
            : "";

        const launchUrl = newTool.type === "desktop" || newTool.type === "both"
            ? normalizeToolUrl(newTool.launchUrl, "desktop")
            : "";

        const downloadUrl = newTool.type === "desktop" || newTool.type === "both"
            ? normalizeToolUrl(newTool.downloadUrl, "desktop")
            : "";

        const primaryHref = newTool.type === "desktop"
            ? launchUrl || downloadUrl
            : webUrl || normalizeToolUrl(newTool.href, "web");

        try {
            await toolsService.createTool({
                id: newTool.id.trim(),
                name: newTool.name.trim(),
                description: newTool.description.trim(),
                color: newTool.color,
                href: primaryHref,
                webUrl: webUrl || null,
                type: newTool.type,
                launchUrl: launchUrl || null,
                downloadUrl: downloadUrl || null,
                iconName: newTool.id.trim(),
            });

            await loadTools();
            setIsAddModalOpen(false);
            setFeedback(null);
            setNewTool({
                id: "",
                name: "",
                description: "",
                color: "bg-blue-500",
                type: "web",
                href: "",
                webUrl: "",
                launchUrl: "",
                downloadUrl: "",
            });
        } catch (error) {
            console.error("Failed to create AI tool:", error);
            setFeedback("Failed to create the AI tool.");
        }
    };

    const handleDeleteTool = async (id: string) => {
        const success = await toolsService.deleteTool(id);
        if (success) await loadTools();
        setToolToDelete(null);
    };

    const visibleTools = tools.filter((tool) => matchesFilter(tool, filter));

    return (
        <div className="space-y-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex-1 text-center sm:text-left">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">AI Productivity Hub</h1>
                    <p className="mt-2 text-base text-muted-foreground sm:mt-4 sm:text-lg">
                        Supercharge your workflow with our suite of intelligent tools.
                    </p>
                </div>

                {isAdmin() && (
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 hover:shadow-primary/40 active:scale-95 sm:w-auto"
                    >
                        <Plus className="h-4 w-4" />
                        Add Tool
                    </button>
                )}
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
                {(["all", "web", "desktop"] as const).map((item) => {
                    const count = tools.filter((tool) => matchesFilter(tool, item)).length;
                    const active = filter === item;

                    return (
                        <button
                            key={item}
                            type="button"
                            onClick={() => setFilter(item)}
                            className={[
                                "cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                                active
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-secondary/50 text-foreground hover:bg-secondary"
                            ].join(" ")}
                        >
                            {item === "all" ? "All" : item.charAt(0).toUpperCase() + item.slice(1)} {count > 0 ? `(${count})` : "(0)"}
                        </button>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {isLoading ? (
                    <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
                        <p className="mt-4 text-sm text-muted-foreground">Loading AI tools…</p>
                    </div>
                ) : visibleTools.length === 0 ? (
                    <div className="col-span-full rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center sm:px-10">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Bot className="h-7 w-7" aria-hidden="true" />
                        </div>
                        <h2 className="text-xl font-semibold text-foreground">No AI tools available</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                            There are currently no AI tools in this category.
                        </p>
                    </div>
                ) : visibleTools.map((tool) => {
                    const originalType = inferToolType(tool);

                    const effectiveType: AIToolType =
                        originalType === "both"
                            ? filter === "desktop"
                                ? "desktop"
                                : filter === "web"
                                    ? "web"
                                    : "both"
                            : originalType;

                    const isDesktop = effectiveType === "desktop";
                    const isWeb = effectiveType === "web";
                    const isBoth = effectiveType === "both";
                    const webUrl = getToolWebUrl(tool);
                    const downloadUrl = getToolDownloadUrl(tool);
                    const hasFullUrl = Boolean(webUrl && /^https?:\/\//i.test(webUrl));
                    // Desktop cards (standalone or part of a "both" card) get a
                    // download shortcut straight on the card, not just buried
                    // inside the launch modal.
                    const showDesktopDownload = (isDesktop || isBoth) && Boolean(downloadUrl);
                    // "both" cards default to opening the web app on click, so
                    // give them an explicit desktop icon too — otherwise the
                    // desktop launch path is only reachable via the Desktop tab.
                    const showDesktopIcon = isDesktop || isBoth;

                    return (
                        <div
                            key={tool.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleCardClick(tool, isDesktop ? "desktop" : "web")}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleCardClick(tool, isDesktop ? "desktop" : "web");
                                }
                            }}
                            className="group relative cursor-pointer overflow-hidden rounded-2xl border border-border bg-card p-6 text-left transition-all hover:shadow-lg hover:shadow-primary/5"
                        >
                            <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl ${tool.color} text-white shadow-lg opacity-90 transition-opacity group-hover:opacity-100`}>
                                <tool.icon className="h-6 w-6" />
                            </div>

                            <div className="flex items-start justify-between gap-3">
                                <h3 className="mb-2 text-xl font-semibold text-foreground transition-colors group-hover:text-primary">{tool.name}</h3>
                                <div className="mt-1 flex shrink-0 items-center gap-2">
                                    {showDesktopIcon && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                openDesktopModal(tool);
                                            }}
                                            className="cursor-pointer rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                            aria-label={`Open ${tool.name} on desktop`}
                                            title={`Open ${tool.name} on desktop`}
                                        >
                                            <Monitor className="h-5 w-5" />
                                        </button>
                                    )}
                                    {!isDesktop && hasFullUrl && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                openWebTool(tool);
                                            }}
                                            className="cursor-pointer rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                            aria-label={`Open ${tool.name} in browser`}
                                            title={`Open ${tool.name} in browser`}
                                        >
                                            <ExternalLink className="h-5 w-5" />
                                        </button>
                                    )}
                                    {showDesktopDownload && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                openDownloadPage(tool);
                                            }}
                                            className="cursor-pointer rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                            aria-label={`Download ${tool.name}`}
                                            title={`Download ${tool.name}`}
                                        >
                                            <Download className="h-5 w-5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <p className="text-sm text-muted-foreground">{tool.description}</p>

                            {isDesktop && (
                                <div className="mt-4 inline-flex items-center rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                                    Open Desktop App
                                </div>
                            )}
                            {isWeb && hasFullUrl && (
                                <div className="mt-4 inline-flex items-center rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                                    Open in Browser
                                </div>
                            )}
                            {isBoth && filter === "all" && (
                                <div className="mt-4 inline-flex items-center rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                                    Web + Desktop
                                </div>
                            )}

                            <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-gradient-to-br from-primary/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

                            {isAdmin() && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setToolToDelete(tool.id);
                                    }}
                                    className="cursor-pointer absolute right-3 top-3 rounded-lg bg-red-500/10 p-2 text-red-600 opacity-0 transition-all hover:bg-red-500/20 group-hover:opacity-100"
                                    aria-label={`Delete ${tool.name}`}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card p-4 shadow-2xl sm:p-6">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-foreground sm:text-2xl">Add New AI Tool</h2>
                            <button
                                onClick={() => { setIsAddModalOpen(false); setFeedback(null); }}
                                className="cursor-pointer rounded-lg p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                aria-label="Close"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {feedback && (
                            <div className="mb-4">
                                <FeedbackMessage message={feedback} variant="validation" onDismiss={() => setFeedback(null)} />
                            </div>
                        )}

                        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Tool ID</label>
                                <input
                                    type="text"
                                    value={newTool.id}
                                    onChange={(e) => setNewTool({ ...newTool, id: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g. claude"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-foreground">Tool Type</label>
                                <select
                                    value={newTool.type}
                                    onChange={(e) => setNewTool({ ...newTool, type: e.target.value as AIToolType })}
                                    className="mt-1 block w-full cursor-pointer rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                >
                                    <option value="web">Web</option>
                                    <option value="desktop">Desktop</option>
                                    <option value="both">Both</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-foreground">Tool Name</label>
                                <input
                                    type="text"
                                    value={newTool.name}
                                    onChange={(e) => setNewTool({ ...newTool, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="e.g. Claude Desktop"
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
                                    className="mt-1 block w-full cursor-pointer rounded-xl border border-border bg-background px-4 py-2 text-foreground"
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

                            {(newTool.type === "web" || newTool.type === "both") && (
                                <div>
                                    <label className="block text-sm font-medium text-foreground">Web URL</label>
                                    <input
                                        type="text"
                                        value={newTool.webUrl || newTool.href}
                                        onChange={(e) => {
                                            const nextWebUrl = e.target.value;
                                            setNewTool({ ...newTool, webUrl: nextWebUrl, href: nextWebUrl });
                                        }}
                                        className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                        placeholder="https://claude.ai/new or /tool"
                                    />
                                </div>
                            )}

                            {(newTool.type === "desktop" || newTool.type === "both") && (
                                <>
                                    <div>
                                        <label className="block text-sm font-medium text-foreground">Launch URL / Desktop protocol</label>
                                        <input
                                            type="text"
                                            value={newTool.launchUrl}
                                            onChange={(e) => setNewTool({ ...newTool, launchUrl: e.target.value })}
                                            className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                            placeholder="claude://claude.ai/new or my-app://open"
                                        />
                                        <p className="mt-1.5 text-xs text-muted-foreground">
                                            Required when Desktop or Both is selected.
                                        </p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-foreground">Download URL</label>
                                        <input
                                            type="text"
                                            value={newTool.downloadUrl}
                                            onChange={(e) => setNewTool({ ...newTool, downloadUrl: e.target.value })}
                                            className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                            placeholder="https://example.com/download"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => { setIsAddModalOpen(false); setFeedback(null); }}
                                className="cursor-pointer flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddTool}
                                className="cursor-pointer flex-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-50"
                            >
                                Add Tool
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {desktopTool && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                    <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-xl font-bold text-foreground sm:text-2xl">{desktopTool.name}</h2>
                            <button
                                type="button"
                                onClick={() => { setDesktopTool(null); setShowDidntOpen(false); }}
                                className="cursor-pointer rounded-lg p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                aria-label="Close"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <p className="text-sm text-muted-foreground">{desktopTool.name} is a desktop application.</p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Open {desktopTool.name} if it is installed, or download it if you don't have it yet.
                        </p>

                        {desktopActionText && (
                            <div className="mt-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm text-foreground">
                                {desktopActionText}
                            </div>
                        )}

                        <div className="mt-5 space-y-3">
                            <button
                                type="button"
                                onClick={handleDesktopOpen}
                                className="cursor-pointer w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 active:scale-95"
                            >
                                Open Desktop App
                            </button>

                            {desktopTool.downloadUrl && (
                                <a
                                    href={desktopTool.downloadUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="cursor-pointer block w-full rounded-xl border border-border bg-secondary/60 px-4 py-2.5 text-center text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80"
                                >
                                    {showDidntOpen ? `Didn't open? Download ${desktopTool.name}` : `Download ${desktopTool.name}`}
                                </a>
                            )}

                            <button
                                type="button"
                                onClick={() => { setDesktopTool(null); setShowDidntOpen(false); }}
                                className="cursor-pointer w-full rounded-xl border border-border bg-transparent px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmationDialog
                open={toolToDelete !== null}
                title="Delete AI tool?"
                message="This tool will be removed from the AI Productivity Hub. This action cannot be undone."
                confirmLabel="Delete tool"
                onCancel={() => setToolToDelete(null)}
                onConfirm={() => toolToDelete && handleDeleteTool(toolToDelete)}
            />
        </div>
    );
}