"use client";

import { Upload, FileText, Play, CheckCircle2 } from "lucide-react";

export function SummarizerTool() {
    return (
        <div className="mx-auto max-w-3xl space-y-8">
            <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-purple-100 text-purple-600 dark:bg-purple-900/20">
                    <Upload className="h-8 w-8" />
                </div>
                <h2 className="mb-2 text-2xl font-bold text-foreground">Upload Meeting Recording</h2>
                <p className="mb-8 text-muted-foreground">
                    Supported formats: MP3, MP4, WAV, M4A (Max 100MB)
                </p>

                <div className="relative mx-auto max-w-md cursor-pointer rounded-xl border-2 border-dashed border-border bg-secondary/30 p-8 transition-colors hover:border-primary hover:bg-secondary/50">
                    <div className="space-y-2">
                        <p className="font-medium text-foreground">Drag and drop your file here</p>
                        <p className="text-sm text-muted-foreground">or click to browse</p>
                    </div>
                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" />
                </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <h3 className="mb-4 font-semibold text-foreground">Recent Summaries</h3>
                <div className="space-y-4">
                    {[
                        { title: "Weekly Product Sync", date: "Today, 10:00 AM", duration: "45 min" },
                        { title: "Q4 Marketing Strategy", date: "Yesterday, 2:30 PM", duration: "1h 15m" },
                        { title: "Design Review: Mobile App", date: "Nov 24, 11:00 AM", duration: "30 min" },
                    ].map((item, i) => (
                        <div key={i} className="flex items-center justify-between rounded-xl border border-border p-4 transition-colors hover:bg-secondary/50">
                            <div className="flex items-center gap-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-600 dark:bg-purple-900/20">
                                    <FileText className="h-5 w-5" />
                                </div>
                                <div>
                                    <h4 className="font-medium text-foreground">{item.title}</h4>
                                    <p className="text-xs text-muted-foreground">{item.date} • {item.duration}</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                                    <Play className="h-4 w-4" />
                                </button>
                                <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
