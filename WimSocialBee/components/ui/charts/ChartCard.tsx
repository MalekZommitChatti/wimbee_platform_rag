"use client";

import React from "react";
import { Loader2, AlertCircle, FileX, LucideIcon } from "lucide-react";

export interface ChartCardProps {
    title: string;
    subtitle?: string;
    icon?: LucideIcon;
    iconColor?: string;
    badge?: string | React.ReactNode;
    action?: React.ReactNode;
    isLoading?: boolean;
    error?: string | null;
    isEmpty?: boolean;
    emptyMessage?: string;
    className?: string;
    children: React.ReactNode;
}

export function ChartCard({
    title,
    subtitle,
    icon: Icon,
    iconColor = "text-[#F5B800] bg-[#F5B800]/10",
    badge,
    action,
    isLoading = false,
    error,
    isEmpty = false,
    emptyMessage = "Insufficient data collected for this date range.",
    className = "",
    children,
}: ChartCardProps) {
    return (
        <div
            className={`rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm transition-all duration-200 ${className}`}
        >
            {/* Header: Wimbee Data Viz Hierarchy (14px SemiBold Title, 12px Subtitle) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div className="flex items-start sm:items-center gap-3">
                    {Icon && (
                        <div className={`rounded-xl p-2.5 shrink-0 ${iconColor}`}>
                            <Icon className="h-5 w-5" />
                        </div>
                    )}
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground">
                                {title}
                            </h3>
                            {badge && (
                                <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border">
                                    {badge}
                                </span>
                            )}
                        </div>
                        {subtitle && (
                            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>

                {action && <div className="self-start sm:self-auto shrink-0">{action}</div>}
            </div>

            {/* Content states */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-14 gap-3 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin text-[#F5B800]" />
                    <p className="text-xs font-medium">Loading analytics data...</p>
                </div>
            ) : error ? (
                <div className="flex flex-col items-center justify-center py-12 rounded-xl border border-dashed border-border bg-card/40 text-center">
                    <AlertCircle className="h-8 w-8 text-rose-500 mb-2" />
                    <p className="text-sm font-semibold text-foreground">Failed to load chart</p>
                    <p className="text-xs text-muted-foreground mt-1">{error}</p>
                </div>
            ) : isEmpty ? (
                <div className="flex flex-col items-center justify-center py-14 rounded-xl border border-dashed border-border bg-card/40 text-center">
                    <FileX className="h-8 w-8 text-muted-foreground opacity-40 mb-2" />
                    <p className="text-sm font-semibold text-foreground">Insufficient Data</p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-xs">{emptyMessage}</p>
                </div>
            ) : (
                <div className="w-full">{children}</div>
            )}
        </div>
    );
}
