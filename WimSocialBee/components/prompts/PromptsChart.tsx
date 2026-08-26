"use client";

import React, { useState, useMemo } from "react";
import {
    Sparkles,
    Hash,
    Layers,
    FolderKanban,
    Tag,
    TrendingUp,
    PieChart as PieChartIcon,
} from "lucide-react";
import { Prompt } from "@/services/PromptsService";
import {
    ChartCard,
    BarChart,
    DonutChart,
    MetricCard,
    WIMBEE_DATA_PALETTE,
} from "@/components/ui/charts";

interface PromptsChartProps {
    prompts: Prompt[];
    selectedCategory?: string | null;
    onSelectCategory?: (category: string | null) => void;
}

// Map categories to Wimbee official palette by fixed index so colors are stable
const CATEGORY_ORDER = [
    "General",
    "Development",
    "Marketing",
    "Productivity",
    "Communication",
    "Creative",
];

function categoryColor(category: string): string {
    const idx = CATEGORY_ORDER.indexOf(category);
    return WIMBEE_DATA_PALETTE[idx >= 0 ? idx : WIMBEE_DATA_PALETTE.length - 1];
}

export function PromptsChart({
    prompts,
    selectedCategory,
    onSelectCategory,
}: PromptsChartProps) {
    const [viewMode, setViewMode] = useState<"bars" | "donut" | "tags">("bars");

    // Compute Category Metrics
    const categoryStats = useMemo(() => {
        const counts: Record<string, number> = {};
        prompts.forEach((p) => {
            const cat = p.category?.trim() || "General";
            counts[cat] = (counts[cat] || 0) + 1;
        });

        const total = prompts.length || 1;
        return Object.entries(counts)
            .map(([category, count]) => ({
                category,
                count,
                percentage: Math.round((count / total) * 100),
            }))
            .sort((a, b) => b.count - a.count);
    }, [prompts]);

    // Compute Tag / Hashtag Metrics
    const tagStats = useMemo(() => {
        const counts: Record<string, number> = {};
        prompts.forEach((p) => {
            (p.tags || []).forEach((tag) => {
                const cleanTag = tag.trim().replace(/^#+/, "");
                if (cleanTag) counts[cleanTag] = (counts[cleanTag] || 0) + 1;
            });
        });
        return Object.entries(counts)
            .map(([tag, count]) => ({ tag, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
    }, [prompts]);

    const totalCategories = categoryStats.length;
    const totalTags = tagStats.length;

    if (prompts.length === 0) return null;

    // Build unified chart items using Wimbee hex palette
    const barItems = categoryStats.map((c) => ({
        id: c.category,
        label: c.category,
        value: c.count,
        percentage: c.percentage,
        color: categoryColor(c.category),
        badge: selectedCategory === c.category ? "Filtered" : undefined,
    }));

    const donutItems = categoryStats.map((c) => ({
        id: c.category,
        label: c.category,
        value: c.count,
        color: categoryColor(c.category),
    }));

    const tabsAction = (
        <div className="inline-flex rounded-xl bg-secondary/60 p-1">
            {[
                { key: "bars" as const, icon: Layers, label: `Categories (${totalCategories})` },
                { key: "donut" as const, icon: PieChartIcon, label: "Share" },
                { key: "tags" as const, icon: Hash, label: `Tags (${totalTags})` },
            ].map(({ key, icon: Icon, label }) => (
                <button
                    key={key}
                    type="button"
                    onClick={() => setViewMode(key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        viewMode === key
                            ? "bg-card text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                </button>
            ))}
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Wimbee KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MetricCard
                    title="Total Prompts"
                    value={prompts.length}
                    sublabel="Curated across workspace"
                    icon={Sparkles}
                    iconColor="text-[#F5B800] bg-[#F5B800]/10"
                />
                <MetricCard
                    title="Categories"
                    value={totalCategories}
                    sublabel="Organized workflow domains"
                    icon={FolderKanban}
                    iconColor="text-[#8B5CF6] bg-[#8B5CF6]/10"
                />
                <MetricCard
                    title="Distinct Tags"
                    value={totalTags}
                    sublabel="Top hashtag topics"
                    icon={Tag}
                    iconColor="text-[#06B6D4] bg-[#06B6D4]/10"
                />
            </div>

            {/* Unified ChartCard */}
            <ChartCard
                title="Prompts Analytics & Distribution"
                subtitle={`Real-time breakdown of ${prompts.length} curated prompts across categories and hashtags`}
                icon={TrendingUp}
                iconColor="text-[#8B5CF6] bg-[#8B5CF6]/10"
                action={tabsAction}
            >
                {viewMode === "bars" && (
                    <BarChart
                        items={barItems}
                        selectedId={selectedCategory}
                        onSelectItem={onSelectCategory}
                        formatValue={(v) => `${v} ${v === 1 ? "prompt" : "prompts"}`}
                    />
                )}

                {viewMode === "donut" && (
                    <div className="py-4">
                        <DonutChart
                            items={donutItems}
                            centerLabel={String(prompts.length)}
                            centerSublabel="Total Prompts"
                        />
                    </div>
                )}

                {viewMode === "tags" && (
                    <div className="space-y-4">
                        <p className="text-xs text-muted-foreground">
                            Most frequently used tags across all active prompts:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {tagStats.map(({ tag, count }, index) => {
                                const maxCount = tagStats[0]?.count || 1;
                                const fillPercent = Math.round((count / maxCount) * 100);
                                const color = WIMBEE_DATA_PALETTE[index % WIMBEE_DATA_PALETTE.length];

                                return (
                                    <div
                                        key={tag}
                                        className="relative flex items-center justify-between overflow-hidden rounded-xl border border-border/70 bg-secondary/20 p-3"
                                    >
                                        {/* Background fill bar */}
                                        <div
                                            className="absolute inset-y-0 left-0 pointer-events-none transition-all duration-500 rounded-l-xl"
                                            style={{
                                                width: `${fillPercent}%`,
                                                backgroundColor: color,
                                                opacity: 0.08,
                                            }}
                                        />
                                        <div className="relative z-10 flex items-center gap-2">
                                            <Hash className="h-3.5 w-3.5" style={{ color }} />
                                            <span className="text-sm font-semibold text-foreground">
                                                #{tag}
                                            </span>
                                        </div>
                                        <span className="relative z-10 rounded-lg bg-card px-2 py-0.5 text-xs font-bold text-muted-foreground border border-border/50 font-mono">
                                            {count} {count === 1 ? "use" : "uses"}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </ChartCard>
        </div>
    );
}
