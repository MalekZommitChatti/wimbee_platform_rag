"use client";

import React, { useEffect, useState } from "react";
import { 
    Shield, 
    KeyRound, 
    Lock, 
    Smartphone, 
    AlertTriangle, 
    Bell, 
    CheckCircle2, 
    Loader2, 
    Laptop, 
    Clock, 
    Eye, 
    EyeOff 
} from "lucide-react";
import { getSecuritySettings, updateSecuritySettings, changeUserPassword, SecuritySettings as SecuritySettingsType } from "@/actions/settings";
import { FeedbackMessage } from "@/components/ui/Feedback";

export default function SecuritySettings() {
    const [settings, setSettings] = useState<SecuritySettingsType | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSavingAlerts, setIsSavingAlerts] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    // Password Change form
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [passwordFeedback, setPasswordFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const data = await getSecuritySettings();
                if (mounted) setSettings(data);
            } catch (err: any) {
                console.error("Failed to load security settings:", err);
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    const handleToggleAlert = async (key: keyof SecuritySettingsType, value: boolean) => {
        if (!settings) return;
        const updated = { ...settings, [key]: value };
        setSettings(updated);
        setIsSavingAlerts(true);
        setFeedback(null);
        try {
            await updateSecuritySettings(updated);
            setFeedback({ type: "success", message: "Security alert preferences saved." });
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to update security alerts." });
        } finally {
            setIsSavingAlerts(false);
        }
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordFeedback(null);

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordFeedback({ type: "error", message: "Please fill in all password fields." });
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordFeedback({ type: "error", message: "New passwords do not match." });
            return;
        }

        if (newPassword.length < 6) {
            setPasswordFeedback({ type: "error", message: "New password must be at least 6 characters long." });
            return;
        }

        setIsChangingPassword(true);
        try {
            await changeUserPassword(currentPassword, newPassword);
            setPasswordFeedback({ type: "success", message: "Password changed successfully." });
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            // Update last password change
            const updated = await getSecuritySettings();
            setSettings(updated);
        } catch (err: any) {
            setPasswordFeedback({ type: "error", message: err.message || "Failed to update password." });
        } finally {
            setIsChangingPassword(false);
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

    return (
        <div className="space-y-8 max-w-3xl">
            {feedback && (
                <FeedbackMessage
                    type={feedback.type}
                    message={feedback.message}
                    onClose={() => setFeedback(null)}
                />
            )}

            {/* Password Management */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-primary" />
                        Password & Authentication
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Update your account password using the secure authentication provider.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {passwordFeedback && (
                        <FeedbackMessage
                            type={passwordFeedback.type}
                            message={passwordFeedback.message}
                            onClose={() => setPasswordFeedback(null)}
                        />
                    )}

                    <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                        <div>
                            <label className="block text-xs font-semibold text-foreground mb-1">
                                Current Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showCurrentPassword ? "text" : "password"}
                                    required
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter your current password"
                                    className="w-full px-3.5 py-2 pr-10 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                                <label className="block text-xs font-semibold text-foreground mb-1">
                                    New Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showNewPassword ? "text" : "password"}
                                        required
                                        minLength={6}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Min. 6 characters"
                                        className="w-full px-3.5 py-2 pr-10 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-foreground mb-1">
                                    Confirm New Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Repeat new password"
                                    className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>
                        </div>

                        {settings?.last_password_change && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                Last changed: {new Date(settings.last_password_change).toLocaleDateString()}
                            </p>
                        )}

                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}
                                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs hover:bg-primary/90 disabled:opacity-40 transition-all shadow-xs"
                            >
                                {isChangingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                <span>Change Password</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Two-Factor Authentication (2FA) */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-primary" />
                        Two-Factor Authentication (2FA)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Add an extra layer of protection to your account with two-step verification.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                    <div className="flex items-start gap-3">
                        <div className={`p-2.5 rounded-xl ${settings?.two_factor_enabled ? 'bg-emerald-500/10 text-emerald-500' : 'bg-secondary text-muted-foreground'}`}>
                            <Shield className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">
                                {settings?.two_factor_enabled ? "Two-Factor Authentication is Enabled" : "Two-Factor Authentication is Disabled"}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                                {settings?.two_factor_enabled
                                    ? "Your account is guarded with secondary authentication challenge."
                                    : "Enable secondary one-time passcodes on new device logins."}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => handleToggleAlert("two_factor_enabled", !settings?.two_factor_enabled)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                            settings?.two_factor_enabled 
                                ? "bg-secondary text-foreground hover:bg-secondary/80 border border-border" 
                                : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                        }`}
                    >
                        {settings?.two_factor_enabled ? "Disable 2FA" : "Enable 2FA"}
                    </button>
                </div>
            </div>

            {/* Security Alerts Preferences */}
            <div className="space-y-4">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                        <Bell className="h-4 w-4 text-primary" />
                        Security & Login Alerts
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Configure immediate notifications for suspicious or important account security events.
                    </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    {/* Security email alerts */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Security Email Alerts</p>
                            <p className="text-xs text-muted-foreground">Receive email alerts for important security notifications</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings?.security_email_alerts ?? true}
                                onChange={(e) => handleToggleAlert("security_email_alerts", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* New login alerts */}
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-border">
                        <div>
                            <p className="text-sm font-semibold text-foreground">New Device & Login Alerts</p>
                            <p className="text-xs text-muted-foreground">Get notified when a new sign-in occurs from an unrecognized device</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings?.new_login_alerts ?? true}
                                onChange={(e) => handleToggleAlert("new_login_alerts", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {/* Password change alerts */}
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-foreground">Password Change Alerts</p>
                            <p className="text-xs text-muted-foreground">Confirm whenever your account password is successfully modified</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings?.password_change_alerts ?? true}
                                onChange={(e) => handleToggleAlert("password_change_alerts", e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5.5 bg-secondary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>
                </div>
            </div>

            {/* Active Session & Device Card */}
            <div className="rounded-2xl border border-border bg-card p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                        <Laptop className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">Active Web Session</p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Current Device
                            </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Authenticated via NextAuth JWT session
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
