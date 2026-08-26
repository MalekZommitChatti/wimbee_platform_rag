"use client";

import React, { useEffect, useState } from "react";
import { 
    Mail, 
    MessageCircle, 
    ThumbsUp, 
    AtSign, 
    UserPlus, 
    Megaphone, 
    Sparkles, 
    Bot, 
    ShieldAlert, 
    Calendar, 
    Loader2, 
    CheckCircle2 
} from "lucide-react";
import { getEmailSettings, updateEmailSettings, EmailSettings as EmailSettingsType } from "@/actions/settings";
import { FeedbackMessage } from "@/components/ui/Feedback";

export default function EmailSettings() {
    const [settings, setSettings] = useState<EmailSettingsType | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const data = await getEmailSettings();
                if (mounted) setSettings(data);
            } catch (err: any) {
                console.error("Failed to load email settings:", err);
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    const handleChange = <K extends keyof EmailSettingsType>(key: K, value: EmailSettingsType[K]) => {
        setSettings((prev) => prev ? { ...prev, [key]: value } : null);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!settings) return;

        setIsSaving(true);
        setFeedback(null);
        try {
            await updateEmailSettings(settings);
            setFeedback({ type: "success", message: "Email preferences saved successfully." });
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to update email preferences." });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-6 w-48 bg-muted rounded" />
                <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-28 rounded-xl bg-muted/40 border border-border" />
                    ))}
                </div>
            </div>
        );
    }

    if (!settings) {
        return (
            <div className="text-center py-10 text-muted-foreground text-sm">
                Unable to load email preferences. Please refresh the page.
            </div>
        );
    }

    return (
        <form onSubmit={handleSave} className="space-y-8 max-w-3xl">
            {feedback && (
                <FeedbackMessage
                    type={feedback.type}
                    message={feedback.message}
                    onClose={() => setFeedback(null)}
                />
            )}

            {/* Social & Feed Notifications */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 text-primary" />
                        Community & Feed Notifications
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Choose which social interactions trigger an email alert.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Comments */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Post Comments</p>
                            <p className="text-xs text-muted-foreground">Receive an email when someone comments on your post</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_comments}
                                onChange={(e) => handleChange("notify_comments", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Replies */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Comment Replies</p>
                            <p className="text-xs text-muted-foreground">Get notified when someone replies directly to your comment</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_replies}
                                onChange={(e) => handleChange("notify_replies", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Likes */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Reactions & Likes</p>
                            <p className="text-xs text-muted-foreground">Receive an email when colleagues like your updates</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_likes}
                                onChange={(e) => handleChange("notify_likes", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Mentions */}
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">@Mentions</p>
                            <p className="text-xs text-muted-foreground">Alert me immediately whenever I am tagged in a conversation</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_mentions}
                                onChange={(e) => handleChange("notify_mentions", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>
                </div>
            </div>

            {/* Network Connections */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <UserPlus className="h-4 w-4 text-primary" />
                        Network Connections
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Manage email notifications for colleague connection invites.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Connection Requests */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">New Connection Requests</p>
                            <p className="text-xs text-muted-foreground">Notify when another employee requests to connect with you</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_connection_requests}
                                onChange={(e) => handleChange("notify_connection_requests", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Connection Accepted */}
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Connection Accepted</p>
                            <p className="text-xs text-muted-foreground">Notify when someone accepts your connection invitation</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_connection_accepted}
                                onChange={(e) => handleChange("notify_connection_accepted", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>
                </div>
            </div>

            {/* Platform Broadcasts & AI Tools */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Megaphone className="h-4 w-4 text-primary" />
                        Platform Broadcasts & AI Updates
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Stay informed regarding company-wide announcements and new AI productivity tools.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Announcements */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Company Announcements</p>
                            <p className="text-xs text-muted-foreground">Official news published to your groups or everyone</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_announcements}
                                onChange={(e) => handleChange("notify_announcements", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Useful Prompts */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Useful AI Prompts</p>
                            <p className="text-xs text-muted-foreground">Updates when new curated prompt templates are added</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_prompts}
                                onChange={(e) => handleChange("notify_prompts", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* AI Tools */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">New AI Productivity Tools</p>
                            <p className="text-xs text-muted-foreground">Notifications when new desktop/web assistants are integrated</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.notify_ai_tools}
                                onChange={(e) => handleChange("notify_ai_tools", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Digest Frequency */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Summary Digest Frequency</p>
                            <p className="text-xs text-muted-foreground">Receive periodic digest summaries of activity you missed</p>
                        </div>
                        <select
                            value={settings.digest_frequency}
                            onChange={(e) => handleChange("digest_frequency", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="daily">Daily Digest</option>
                            <option value="weekly">Weekly Digest</option>
                            <option value="never">Never (Turn off digest)</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2 flex justify-end">
                <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 transition-all shadow-xs active:scale-98"
                >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Save Email Preferences</span>
                </button>
            </div>
        </form>
    );
}
