"use client";

import React, { useEffect, useState } from "react";
import { 
    Eye, 
    Lock, 
    Globe, 
    Users, 
    UserX, 
    CheckCircle2, 
    AlertCircle, 
    Loader2, 
    Search, 
    Phone, 
    Mail, 
    AtSign, 
    Activity, 
    Clock, 
    ShieldCheck 
} from "lucide-react";
import { getPrivacySettings, updatePrivacySettings, PrivacySettings as PrivacySettingsType } from "@/actions/settings";
import { FeedbackMessage } from "@/components/ui/Feedback";

export default function PrivacySettings() {
    const [settings, setSettings] = useState<PrivacySettingsType | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const data = await getPrivacySettings();
                if (mounted) setSettings(data);
            } catch (err: any) {
                console.error("Failed to load privacy settings:", err);
                if (mounted) setFeedback({ type: "error", message: "Failed to load privacy settings." });
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    const handleChange = <K extends keyof PrivacySettingsType>(key: K, value: PrivacySettingsType[K]) => {
        setSettings((prev) => prev ? { ...prev, [key]: value } : null);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!settings) return;

        setIsSaving(true);
        setFeedback(null);
        try {
            await updatePrivacySettings(settings);
            setFeedback({ type: "success", message: "Privacy settings updated successfully." });
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to update privacy settings." });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-6 w-48 bg-muted rounded" />
                <div className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-20 rounded-xl bg-muted/40 border border-border" />
                    ))}
                </div>
            </div>
        );
    }

    if (!settings) {
        return (
            <div className="text-center py-10 text-muted-foreground text-sm">
                Unable to load privacy preferences. Please refresh the page.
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

            {/* Profile & Information Visibility */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Eye className="h-4 w-4 text-primary" />
                        Profile & Information Visibility
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Control who can view your profile and contact information across the enterprise network.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Profile Visibility */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Profile Visibility</p>
                            <p className="text-xs text-muted-foreground">Who can view your full bio, role, and activity</p>
                        </div>
                        <select
                            value={settings.profile_visibility}
                            onChange={(e) => handleChange("profile_visibility", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="public">Everyone (All colleagues)</option>
                            <option value="connections">Connections Only</option>
                            <option value="none">Only Me (Private)</option>
                        </select>
                    </div>

                    {/* Post Visibility */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Default Post Audience</p>
                            <p className="text-xs text-muted-foreground">Default visibility for new feed publications</p>
                        </div>
                        <select
                            value={settings.post_visibility}
                            onChange={(e) => handleChange("post_visibility", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="public">Public Feed</option>
                            <option value="connections">Connections Only</option>
                        </select>
                    </div>

                    {/* Email Visibility */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Email Address Visibility</p>
                            <p className="text-xs text-muted-foreground">Display email address on profile cards</p>
                        </div>
                        <select
                            value={settings.email_visibility}
                            onChange={(e) => handleChange("email_visibility", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="public">Visible to All</option>
                            <option value="connections">Connections Only</option>
                            <option value="none">Hidden</option>
                        </select>
                    </div>

                    {/* Phone Visibility */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Phone Number Visibility</p>
                            <p className="text-xs text-muted-foreground">Display telephone number on profile cards</p>
                        </div>
                        <select
                            value={settings.phone_visibility}
                            onChange={(e) => handleChange("phone_visibility", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="public">Visible to All</option>
                            <option value="connections">Connections Only</option>
                            <option value="none">Hidden</option>
                        </select>
                    </div>

                    {/* Connections List Visibility */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Network Connections Visibility</p>
                            <p className="text-xs text-muted-foreground">Who can see your colleague connection list</p>
                        </div>
                        <select
                            value={settings.connections_visibility}
                            onChange={(e) => handleChange("connections_visibility", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="public">Visible to All</option>
                            <option value="connections">Connections Only</option>
                            <option value="none">Only Me</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Interactions & Mentions */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <AtSign className="h-4 w-4 text-primary" />
                        Interactions & Mentions
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Manage who can interact with you and tag your account.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Who can mention me */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Who Can Mention You</p>
                            <p className="text-xs text-muted-foreground">Allow @mention tagging in posts and comments</p>
                        </div>
                        <select
                            value={settings.who_can_mention}
                            onChange={(e) => handleChange("who_can_mention", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="everyone">Everyone</option>
                            <option value="connections">Connections Only</option>
                            <option value="none">No One</option>
                        </select>
                    </div>

                    {/* Who can connect */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Connection Requests</p>
                            <p className="text-xs text-muted-foreground">Who can send you new connection requests</p>
                        </div>
                        <select
                            value={settings.who_can_connect}
                            onChange={(e) => handleChange("who_can_connect", e.target.value as any)}
                            className="px-3 py-1.5 rounded-xl bg-secondary/80 border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="everyone">Everyone</option>
                            <option value="none">Nobody (Disable requests)</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Status & Search Visibility */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Activity className="h-4 w-4 text-primary" />
                        Status & Search Presence
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Manage your real-time presence and platform discoverability.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Online Status */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Show Online Indicator</p>
                            <p className="text-xs text-muted-foreground">Display green active status in direct messaging</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.show_online_status}
                                onChange={(e) => handleChange("show_online_status", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Last Active */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Show Last Active Timestamp</p>
                            <p className="text-xs text-muted-foreground">Allow colleagues to see when you were last active</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.show_last_active}
                                onChange={(e) => handleChange("show_last_active", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Profile Search Visibility */}
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Search Discoverability</p>
                            <p className="text-xs text-muted-foreground">Include your profile in platform directory and search bar</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.search_visibility}
                                onChange={(e) => handleChange("search_visibility", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>
                </div>
            </div>

            {/* Submit Action */}
            <div className="pt-2 flex justify-end">
                <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 disabled:opacity-40 transition-all shadow-xs active:scale-98"
                >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Save Privacy Settings</span>
                </button>
            </div>
        </form>
    );
}
