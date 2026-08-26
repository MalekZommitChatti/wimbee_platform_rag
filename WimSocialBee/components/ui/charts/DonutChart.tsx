"use client";

import React, { useState } from "react";
import { WIMBEE_DATA_PALETTE } from "./BarChart";

export interface DonutChartItem {
    id?: string;
    label: string;
    value: number;
    color?: string; // Hex color for SVG stroke
}

export interface DonutChartProps {
    items: DonutChartItem[];
    centerLabel?: string;
    centerSublabel?: string;
    size?: number;
    thickness?: number;
    maxSlices?: number;
    className?: string;
}

export function DonutChart({
    items,
    centerLabel,
    centerSublabel = "Total",
    size = 180,
    thickness = 22,
    maxSlices = 5,
    className = "",
}: DonutChartProps) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    // Limit to maxSlices and group rest into "Other" per Wimbee spec
    const processedItems: (DonutChartItem & { color: string })[] = (() => {
        if (items.length <= maxSlices) {
            return items.map((item, idx) => ({
                ...item,
                color: item.color || WIMBEE_DATA_PALETTE[idx % WIMBEE_DATA_PALETTE.length],
            }));
        }

        const topItems = items.slice(0, maxSlices).map((item, idx) => ({
            ...item,
            color: item.color || WIMBEE_DATA_PALETTE[idx % WIMBEE_DATA_PALETTE.length],
        }));

        const otherValue = items.slice(maxSlices).reduce((acc, curr) => acc + curr.value, 0);
        if (otherValue > 0) {
            topItems.push({
                id: "other",
                label: "Other",
                value: otherValue,
                color: "#94A3B8", // Neutral Slate 400
            });
        }

        return topItems;
    })();

    const total = processedItems.reduce((sum, item) => sum + item.value, 0) || 1;
    // Inner Radius Ratio 70% per Wimbee spec
    const radius = (size - thickness) / 2;
    const circumference = 2 * Math.PI * radius;

    let accumulatedAngle = 0;

    const segments = processedItems.map((item, index) => {
        const strokeDasharray = `${(item.value / total) * circumference} ${circumference}`;
        const strokeDashoffset = -accumulatedAngle;
        accumulatedAngle += (item.value / total) * circumference;

        const isHovered = hoveredIndex === index;
        const isDimmed = hoveredIndex !== null && !isHovered;

        return {
            ...item,
            strokeDasharray,
            strokeDashoffset,
            percentage: Math.round((item.value / total) * 100),
            isHovered,
            isDimmed,
        };
    });

    const activeItem = hoveredIndex !== null ? processedItems[hoveredIndex] : null;

    return (
        <div
            className={`flex flex-col sm:flex-row items-center justify-center gap-6 ${className}`}
        >
            {/* SVG Donut */}
            <div
                className="relative flex items-center justify-center shrink-0"
                style={{ width: size, height: size }}
            >
                <svg width={size} height={size} className="rotate-[-90deg]">
                    {/* Background Track */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="transparent"
                        stroke="currentColor"
                        className="text-secondary/50"
                        strokeWidth={thickness}
                    />

                    {/* Donut Segments */}
                    {segments.map((seg, i) => (
                        <circle
                            key={seg.id || seg.label}
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            fill="transparent"
                            stroke={seg.color}
                            strokeWidth={seg.isHovered ? thickness + 4 : thickness}
                            strokeDasharray={seg.strokeDasharray}
                            strokeDashoffset={seg.strokeDashoffset}
                            strokeLinecap="round"
                            className="transition-all duration-300 cursor-pointer"
                            opacity={seg.isDimmed ? 0.3 : 1}
                            onMouseEnter={() => setHoveredIndex(i)}
                            onMouseLeave={() => setHoveredIndex(null)}
                        />
                    ))}
                </svg>

                {/* Center Aggregate Canvas */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-2">
                    <span className="text-2xl font-bold tracking-tight text-foreground font-mono leading-none">
                        {activeItem ? activeItem.value : (centerLabel ?? total)}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground mt-1 truncate max-w-[100px]">
                        {activeItem ? activeItem.label : centerSublabel}
                    </span>
                </div>
            </div>

            {/* Legend (16px offset, 12px font per Wimbee spec) */}
            <div className="flex flex-col gap-2 min-w-[150px] w-full sm:w-auto">
                {processedItems.map((item, i) => {
                    const percent = Math.round((item.value / total) * 100);
                    const isHovered = hoveredIndex === i;
                    const isDimmed = hoveredIndex !== null && !isHovered;

                    return (
                        <div
                            key={item.id || item.label}
                            onMouseEnter={() => setHoveredIndex(i)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            className={`flex items-center justify-between gap-3 text-xs p-1.5 rounded-lg transition-all cursor-pointer ${
                                isDimmed ? "opacity-30" : "opacity-100"
                            } ${isHovered ? "bg-secondary" : "hover:bg-secondary/50"}`}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: item.color }}
                                />
                                <span className="text-muted-foreground font-medium truncate">
                                    {item.label}
                                </span>
                            </div>
                            <span className="font-semibold text-foreground font-mono text-[11px]">
                                {percent}%
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
