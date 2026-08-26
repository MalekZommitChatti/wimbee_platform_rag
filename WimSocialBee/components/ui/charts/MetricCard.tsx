"use client";

import React from "react";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

export interface MetricCardProps {
    title: string;
    value: string | number;
    sublabel?: string;
    icon?: LucideIcon;
    iconColor?: string;
    trend?: {
        value: string;
        isPositive: boolean;
    };
    className?: string;
}

export function MetricCard({
    title,
    value,
    sublabel,
    icon: Icon,
    iconColor = "text-[#F5B800] bg-[#F5B800]/10",
    trend,
    className = "",
}: MetricCardProps) {
    return (
        <div
            className={`rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm transition-all hover:shadow-md ${className}`}
        >
            {/* Header row: 12px muted title + icon */}
            <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-muted-foreground truncate">
                    {title}
                </span>
                {Icon && (
                    <div className={`rounded-xl p-2 shrink-0 ${iconColor}`}>
                        <Icon className="h-4 w-4" />
                    </div>
                )}
            </div>

            {/* Value: large monospaced bold per Wimbee Data Viz Typography */}
            <div className="flex items-baseline justify-between gap-2 mt-1">
                <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-mono">
                    {value}
                </p>
                {trend && (
                    <div
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            trend.isPositive
                                ? "bg-[#10B981]/10 text-[#10B981]"
                                : "bg-[#EF4444]/10 text-[#EF4444]"
                        }`}
                    >
                        {trend.isPositive ? (
                            <TrendingUp className="h-3 w-3" />
                        ) : (
                            <TrendingDown className="h-3 w-3" />
                        )}
                        <span className="font-mono">{trend.value}</span>
                    </div>
                )}
            </div>

            {/* Sublabel: 12px Regular muted per Wimbee spec */}
            {sublabel && (
                <p className="text-xs text-muted-foreground mt-1.5 truncate">
                    {sublabel}
                </p>
            )}
        </div>
    );
}
