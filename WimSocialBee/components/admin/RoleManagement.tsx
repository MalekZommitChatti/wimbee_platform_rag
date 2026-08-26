"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCategoryAccesses, updateCategoryAccess, CategoryFeatureKeys } from "@/actions/role";
import { getTools } from "@/actions/tool";
import { getPrompts } from "@/actions/prompt";
import { CategoryAccess, UserCategory } from "@/types/types";
import { ShieldAlert, Loader2, Check, ChevronRight, Bot, Lightbulb, MessageCircleQuestion, ShieldCheck, LayoutDashboard } from "lucide-react";

const CATEGORIES: { name: UserCategory; color: string; bg: string }[] = [
    { name: "Top Management", color: "text-violet-600", bg: "bg-violet-500/10 border-violet-500/20" },
    { name: "Operation",      color: "text-blue-600",   bg: "bg-blue-500/10 border-blue-500/20" },
    { name: "HR",             color: "text-pink-600",   bg: "bg-pink-500/10 border-pink-500/20" },
    { name: "Sales",          color: "text-green-600",  bg: "bg-green-500/10 border-green-500/20" },
    { name: "Finance",        color: "text-amber-600",  bg: "bg-amber-500/10 border-amber-500/20" },
    { name: "Public",         color: "text-slate-600",  bg: "bg-slate-500/10 border-slate-500/20" },
];

const ASK_WIMBEE_OPTIONS = ["Company Data", "Financials", "HR Data", "Sales Reports", "Public Docs"];

// Keys must match section identifiers used in Sidebar.tsx expandedSections
const SIDEBAR_SECTIONS = [
    { key: "menu",       label: "Menu (Feed, Network, Settings)" },
    { key: "management", label: "Management" },
    { key: "people",     label: "Wimbee'z People System" },
    { key: "csr",        label: "CSR" },
    { key: "sales",      label: "Sales" },
    { key: "innovation", label: "Innovation Lab" },
    { key: "tools",      label: "AI & Tools" },
];

export function RoleManagement() {
    const [accessList, setAccessList]         = useState<CategoryAccess[]>([]);
    const [availableTools, setAvailableTools] = useState<string[]>([]);
    const [availablePrompts, setAvailablePrompts] = useState<string[]>([]);
    const [loading, setLoading]               = useState(true);
    const [saving, setSaving]                 = useState<string | null>(null);
    const [selected, setSelected]             = useState<UserCategory>("Top Management");
    const [statusMessage, setStatusMessage]   = useState<{ type: 'success' | 'error', text: string } | null>(null);

    const router = useRouter();

    useEffect(() => { loadAll(); }, []);

    const loadAll = async () => {
        try {
            const [categories, tools, prompts] = await Promise.all([
                getCategoryAccesses(),
                getTools(),
                getPrompts(),
            ]);
            setAccessList(categories);
            setAvailableTools(tools.map((t: any) => t.name));
            setAvailablePrompts([...new Set(prompts.map((p: any) => p.category as string).filter(Boolean))]);
        } catch (err) {
            console.error(err);
            setStatusMessage({ type: 'error', text: 'Failed to load role configuration' });
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = async (category: string, feature: CategoryFeatureKeys, value: string) => {
        const config = accessList.find(c => c.category === category);
        if (!config) return;

        const current = Array.isArray(config[feature]) ? [...config[feature]] : [];
        const next = current.includes(value)
            ? current.filter(i => i !== value)
            : [...current, value];

        // Optimistically update UI
        setAccessList(prev => prev.map(c =>
            c.category === category ? { ...c, [feature]: next } : c
        ));

        try {
            setSaving(`${category}-${feature}-${value}`);
            await updateCategoryAccess(category, feature, next);
            setStatusMessage({ type: 'success', text: 'Permissions saved' });
            // Refresh server components / sidebar to reflect new permissions
            try { router.refresh(); } catch (e) { /* ignore */ }
        } catch (err: any) {
            console.error('[RoleManagement] update failed', err);
            // Revert UI and reload authoritative data
            await loadAll();
            setStatusMessage({ type: 'error', text: err?.message || 'Failed to save permissions' });
        } finally {
            setSaving(null);
            // clear status message after a short delay
            setTimeout(() => setStatusMessage(null), 3000);
        }
    };

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (accessList.length === 0) {
        return (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-8 text-center dark:border-amber-900/50 dark:bg-amber-900/10">
                <ShieldAlert className="mx-auto h-12 w-12 text-amber-500 mb-4" />
                <h3 className="text-xl font-bold text-amber-900 dark:text-amber-200">Database Setup Required</h3>
                <p className="mt-2 text-amber-800 dark:text-amber-300">
                    The CategoryAccess table is missing. Please run the SQL migration in your Supabase dashboard.
                </p>
            </div>
        );
    }

    const selectedCat = CATEGORIES.find(c => c.name === selected)!;
    const config = accessList.find(c => c.category === selected) || {
        id: "", category: selected,
        allowed_tools: [], allowed_prompts: [],
        allowed_subcategories: [], allowed_ask_wimbee: [],
    };

    const totalAllowed =
        (config.allowed_tools?.length || 0) +
        (config.allowed_prompts?.length || 0) +
        (config.allowed_ask_wimbee?.length || 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Role Restrictions</h1>
                <p className="mt-1 text-muted-foreground">Configure feature access per user category</p>
                {statusMessage && (
                    <div className={`mt-3 inline-flex items-center rounded-md px-3 py-1 text-sm font-medium ${statusMessage.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-rose-100 text-rose-800'}`}>
                        {statusMessage.text}
                    </div>
                )}
            </div>

            <div className="flex gap-6 items-start">
                {/* ── Category Sidebar ── */}
                <aside className="w-56 shrink-0 rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
                    <div className="px-4 py-3 border-b border-border bg-secondary/30">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Categories</p>
                    </div>
                    <ul className="py-2">
                        {CATEGORIES.map(cat => {
                            const isActive = cat.name === selected;
                            const catConfig = accessList.find(c => c.category === cat.name);
                            const count = catConfig
                                ? (catConfig.allowed_tools?.length || 0) +
                                  (catConfig.allowed_prompts?.length || 0) +
                                  (catConfig.allowed_ask_wimbee?.length || 0)
                                : 0;

                            return (
                                <li key={cat.name}>
                                    <button
                                        onClick={() => setSelected(cat.name)}
                                        className={`w-full flex items-center justify-between px-4 py-3 text-sm transition-all ${
                                            isActive
                                            ? "bg-primary/10 text-primary font-semibold border-r-2 border-primary"
                                            : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                                        }`}
                                    >
                                        <span className="flex items-center gap-2">
                                            <span className={`h-2 w-2 rounded-full ${isActive ? "bg-primary" : "bg-muted-foreground/40"}`} />
                                            {cat.name}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            {count > 0 && (
                                                <span className={`text-xs font-bold rounded-full px-1.5 py-0.5 ${isActive ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"}`}>
                                                    {count}
                                                </span>
                                            )}
                                            <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isActive ? "rotate-90 text-primary" : ""}`} />
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </aside>

                {/* ── Configuration Panel ── */}
                <div className="flex-1 space-y-4">
                    {/* Category header card */}
                    <div className={`rounded-2xl border p-5 flex items-center justify-between ${selectedCat.bg}`}>
                        <div>
                            <h2 className={`text-2xl font-bold ${selectedCat.color}`}>{selected}</h2>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                {totalAllowed > 0
                                    ? `${totalAllowed} permission${totalAllowed !== 1 ? "s" : ""} configured`
                                    : "No restrictions set — all features are accessible"}
                            </p>
                        </div>
                        <ShieldCheck className={`h-10 w-10 opacity-40 ${selectedCat.color}`} />
                    </div>

                    {/* Permission sections */}
                    <div className="grid gap-4">
                        <PermissionSection
                            icon={<Bot className="h-4 w-4" />}
                            title="AI Tools"
                            description="Which AI tools this category can use"
                            items={availableTools}
                            selectedItems={config.allowed_tools || []}
                            onToggle={val => handleToggle(selected, "allowed_tools", val)}
                            saving={saving}
                            savingPrefix={`${selected}-allowed_tools`}
                            emptyMessage="No AI tools found in the database yet."
                        />
                        <PermissionSection
                            icon={<Lightbulb className="h-4 w-4" />}
                            title="Prompt Categories"
                            description="Which prompt categories this role can view"
                            items={availablePrompts}
                            selectedItems={config.allowed_prompts || []}
                            onToggle={val => handleToggle(selected, "allowed_prompts", val)}
                            saving={saving}
                            savingPrefix={`${selected}-allowed_prompts`}
                            emptyMessage="No prompt categories found."
                        />
                        <PermissionSection
                            icon={<MessageCircleQuestion className="h-4 w-4" />}
                            title="Ask Wimbee Access"
                            description="What topics the AI assistant is restricted to for this role"
                            items={ASK_WIMBEE_OPTIONS}
                            selectedItems={config.allowed_ask_wimbee || []}
                            onToggle={val => handleToggle(selected, "allowed_ask_wimbee", val)}
                            saving={saving}
                            savingPrefix={`${selected}-allowed_ask_wimbee`}
                            emptyMessage=""
                        />
                        <PermissionSection
                            icon={<LayoutDashboard className="h-4 w-4" />}
                            title="Sidebar Sections"
                            description="Which navigation sections are visible for this category (empty = all visible)"
                            items={SIDEBAR_SECTIONS.map(s => s.key)}
                            itemLabels={Object.fromEntries(SIDEBAR_SECTIONS.map(s => [s.key, s.label]))}
                            selectedItems={config.allowed_subcategories || []}
                            onToggle={val => handleToggle(selected, "allowed_subcategories", val)}
                            saving={saving}
                            savingPrefix={`${selected}-allowed_subcategories`}
                            emptyMessage=""
                        />

                        {/* Admin pages delegation */}
                        <PermissionSection
                            icon={<ShieldCheck className="h-4 w-4" />}
                            title="Admin Pages"
                            description="Delegate specific admin pages to this category (admins always keep full access)."
                            items={["admin.users", "admin.roles"]}
                            itemLabels={{"admin.users": "User Management", "admin.roles": "Role Management"}}
                            selectedItems={config.allowed_admin_pages || []}
                            onToggle={val => handleToggle(selected, "allowed_admin_pages", val)}
                            saving={saving}
                            savingPrefix={`${selected}-allowed_admin_pages`}
                            emptyMessage="No admin pages available to delegate"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

function PermissionSection({
    icon, title, description, items, itemLabels, selectedItems, onToggle, saving, savingPrefix, emptyMessage
}: {
    icon: React.ReactNode;
    title: string;
    description: string;
    items: string[];
    itemLabels?: Record<string, string>;
    selectedItems: string[];
    onToggle: (val: string) => void;
    saving: string | null;
    savingPrefix: string;
    emptyMessage: string;
}) {
    const isSectionSaving = saving?.startsWith(savingPrefix);
    return (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        {icon}
                    </div>
                    <div>
                        <h3 className="font-semibold text-foreground text-sm">{title}</h3>
                        <p className="text-xs text-muted-foreground">{description}</p>
                    </div>
                </div>
                {isSectionSaving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>

            {items.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">{emptyMessage}</p>
            ) : (
                <div className="flex flex-wrap gap-2">
                    {items.map(item => {
                        const isOn = selectedItems.includes(item);
                        const label = itemLabels ? itemLabels[item] : item;
                        return (
                            <button
                                key={item}
                                onClick={() => onToggle(item)}
                                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all duration-150 ${
                                    isOn
                                    ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20 scale-105"
                                    : "bg-secondary/50 text-muted-foreground border-border hover:bg-secondary hover:text-foreground hover:scale-105"
                                }`}
                            >
                                <span className={`h-1.5 w-1.5 rounded-full transition-colors ${isOn ? "bg-primary-foreground" : "bg-muted-foreground/50"}`} />
                                {label}
                                {isOn && <Check className="h-3 w-3 ml-0.5" />}
                            </button>
                        );
                    })}
                </div>
            )}

            {selectedItems.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                    {selectedItems.length} of {items.length || "?"} enabled
                    {items.length > 0 && selectedItems.length < items.length && " — remaining are blocked"}
                </p>
            )}
            {selectedItems.length === 0 && items.length > 0 && (
                <p className="mt-3 text-xs text-amber-500">None selected — all {items.length} tool(s)/feature(s) are blocked</p>
            )}
        </div>
    );
}
