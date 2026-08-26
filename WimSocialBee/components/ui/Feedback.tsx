"use client";

import { AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { useEffect } from "react";

export type FeedbackVariant = "error" | "warning" | "success" | "validation";

interface FeedbackMessageProps {
    message: string;
    variant?: FeedbackVariant;
    onDismiss?: () => void;
}

const variantStyles: Record<FeedbackVariant, { container: string; icon: typeof Info }> = {
    error: { container: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300", icon: AlertTriangle },
    warning: { container: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300", icon: AlertTriangle },
    success: { container: "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300", icon: CheckCircle2 },
    validation: { container: "border-primary/20 bg-primary/5 text-foreground", icon: Info },
};

export function FeedbackMessage({ message, variant = "error", onDismiss }: FeedbackMessageProps) {
    const style = variantStyles[variant];
    const Icon = style.icon;

    return (
        <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.container}`} role="alert">
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="flex-1">{message}</p>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    className="rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100"
                    aria-label="Dismiss message"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

interface ConfirmationDialogProps {
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isLoading?: boolean;
    error?: string | null;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmationDialog({
    open,
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    isLoading = false,
    error,
    onConfirm,
    onCancel,
}: ConfirmationDialogProps) {
    useEffect(() => {
        if (!open) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onCancel();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [open, onCancel]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" role="presentation" onMouseDown={onCancel}>
            <div
                className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
                role="dialog"
                aria-modal="true"
                aria-labelledby="feedback-dialog-title"
                aria-describedby="feedback-dialog-message"
                onMouseDown={(event) => event.stopPropagation()}
            >
                <h2 id="feedback-dialog-title" className="text-xl font-semibold text-foreground">{title}</h2>
                <p id="feedback-dialog-message" className="mt-3 text-sm text-muted-foreground">{message}</p>

                {error && (
                    <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                        {error}
                    </div>
                )}

                <div className="mt-6 flex gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isLoading}
                        className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoading}
                        className="flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>{confirmLabel}</span>
                            </>
                        ) : (
                            confirmLabel
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
