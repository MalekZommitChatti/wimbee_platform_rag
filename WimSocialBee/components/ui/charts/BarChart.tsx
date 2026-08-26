"use client";

import React, { useState } from "react";

export interface BarChartItem {
    id?: string;
    label: string;
    value: number;
    secondaryLabel?: string;
    percentage?: number;
    color?: string; // Hex code or CSS background class
    badge?: string;
}

export interface BarChartProps {
    items: BarChartItem[];
    maxValue?: number;
    formatValue?: (val: number) => string;
    selectedId?: string | null;
    onSelectItem?: (id: string | null) => void;
    showPercentage?: boolean;
    layout?: "horizontal" | "vertical";
    className?: string;
}

// Official Wimbee Data Scale Palette (v2.4)
export const WIMBEE_DATA_PALETTE = [
    "#F5B800", // Bee Gold (Primary)
    "#06B6D4", // Electric Cyan (Secondary)
    "#6366F1", // Deep Indigo (Tertiary)
    "#10B981", // Emerald Green (Growth)
    "#F43F5E", // Sunset Coral (Campaigns/Alerts)
    "#8B5CF6", // Plum Purple (Audience/Segments)
];

export const WIMBEE_DATA_BG_CLASSES = [
    "bg-[#F5B800]",
    "bg-[#06B6D4]",
    "bg-[#6366F1]",
    "bg-[#10B981]",
    "bg-[#F43F5E]",
    "bg-[#8B5CF6]",
];

export function BarChart({
    items,
    maxValue,
    formatValue = (v) => String(v),
    selectedId,
    onSelectItem,
    showPercentage = true,
    layout = "horizontal",
    className = "",
}: BarChartProps) {
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const total = items.reduce((acc, item) => acc + item.value, 0) || 1;
    const computedMax = maxValue || Math.max(...items.map((i) => i.value), 1);

    if (items.length === 0) return null;

    if (layout === "vertical") {
        return (
            <div className={`space-y-4 ${className}`}>
                <div className="flex items-end justify-between gap-3 sm:gap-4 h-48 pt-8 pb-2 border-b border-border/80 relative">
                    {items.map((item, index) => {
                        const itemPercent = Math.round((item.value / computedMax) * 100);
                        const itemId = item.id || item.label;
                        const isSelected = selectedId === itemId;
                        const isHovered = hoveredId === itemId;
                        const isDimmed = hoveredId !== null && !isHovered;
                        const color = item.color || WIMBEE_DATA_PALETTE[index % WIMBEE_DATA_PALETTE.length];

                        return (
                            <div
                                key={itemId}
                                onMouseEnter={() => setHoveredId(itemId)}
                                onMouseLeave={() => setHoveredId(null)}
                                onClick={() => onSelectItem?.(isSelected ? null : itemId)}
                                className={`group relative flex flex-col items-center flex-1 h-full justify-end transition-opacity duration-200 ${
                                    isDimmed ? "opacity-30" : "opacity-100"
                                } ${onSelectItem ? "cursor-pointer" : ""}`}
                            >
                                {/* Wimbee Tooltip Overlay */}
                                <div
                                    className={`absolute -top-7 mb-2 transition-all duration-150 z-20 pointer-events-none rounded-lg px-2.5 py-1 text-xs font-semibold shadow-xl border border-border/80 bg-slate-900 text-white dark:bg-slate-950 whitespace-nowrap ${
                                        isHovered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
                                    }`}
                                >
                                    <span className="font-mono">{formatValue(item.value)}</span>
                                </div>

                                {/* Vertical Bar with 4px top radius per Wimbee spec */}
                                <div className="w-full max-w-[48px] bg-secondary/50 rounded-t-[4px] overflow-hidden h-full flex items-end">
                                    <div
                                        className={`w-full rounded-t-[4px] transition-all duration-500 ${
                                            isSelected ? "ring-2 ring-primary" : ""
                                        }`}
                                        style={{
                                            height: `${Math.max(itemPercent, 4)}%`,
                                            backgroundColor: color.startsWith("#") ? color : undefined,
                                        }}
                                    />
                                </div>

                                {/* Axis Label: 11px Medium */}
                                <span className="text-[11px] font-medium text-muted-foreground mt-2 truncate max-w-[64px] text-center">
                                    {item.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    // Horizontal Layout (Wimbee Data Viz Style)
    return (
        <div className={`space-y-3 ${className}`}>
            {items.map((item, index) => {
                const itemPercent = item.percentage ?? Math.round((item.value / total) * 100);
                const itemId = item.id || item.label;
                const isSelected = selectedId === itemId;
                const isHovered = hoveredId === itemId;
                const isDimmed = hoveredId !== null && !isHovered;
                const color = item.color || WIMBEE_DATA_PALETTE[index % WIMBEE_DATA_PALETTE.length];

                return (
                    <div
                        key={itemId}
                        onMouseEnter={() => setHoveredId(itemId)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => onSelectItem?.(isSelected ? null : itemId)}
                        className={`group rounded-xl border p-3 transition-all duration-200 ${
                            onSelectItem ? "cursor-pointer" : ""
                        } ${
                            isDimmed ? "opacity-30" : "opacity-100"
                        } ${
                            isSelected
                                ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                                : "border-border/60 bg-secondary/15 hover:border-border hover:bg-secondary/40"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{
                                        backgroundColor: color.startsWith("#") ? color : undefined,
                                    }}
                                />
                                <span className="text-xs font-semibold text-foreground truncate">
                                    {item.label}
                                </span>
                                {item.badge && (
                                    <span className="text-[10px] uppercase font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10">
                                        {item.badge}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium">
                                <span className="font-semibold text-foreground font-mono">
                                    {formatValue(item.value)}
                                </span>
                                {showPercentage && (
                                    <span className="text-muted-foreground font-mono text-[11px]">
                                        ({itemPercent}%)
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Progress Track */}
                        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/70">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${Math.max(itemPercent, 4)}%`,
                                    backgroundColor: color.startsWith("#") ? color : undefined,
                                }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
