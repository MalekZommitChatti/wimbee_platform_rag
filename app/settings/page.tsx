"use client";

import { useState, useEffect } from "react";
import { Bell, Lock, User, Palette, Globe, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export default function SettingsPage() {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [notifications, setNotifications] = useState({
        email: true,
        push: false
    });

    // Avoid hydration mismatch
    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Settings</h1>
                <p className="mt-2 text-muted-foreground">Manage your account preferences and application settings.</p>
            </div>

            <div className="grid gap-6">
                {/* Profile Settings */}
                <div className="rounded-2xl border border-border bg-card p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="rounded-lg bg-primary/10 p-3 text-primary">
                            <User className="h-6 w-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">Profile Settings</h2>
                            <p className="text-sm text-muted-foreground">Update your personal information</p>
                        </div>
                    </div>
                    <div className="space-y-4 pl-16">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Full Name</label>
                                <input type="text" className="w-full rounded-xl border border-border bg-background px-4 py-2" defaultValue="Habib Fehmi" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Job Title</label>
                                <input type="text" className="w-full rounded-xl border border-border bg-background px-4 py-2" defaultValue="Product Designer" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Notifications */}
                <div className="rounded-2xl border border-border bg-card p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="rounded-lg bg-orange-500/10 p-3 text-orange-600">
                            <Bell className="h-6 w-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">Notifications</h2>
                            <p className="text-sm text-muted-foreground">Configure how you receive alerts</p>
                        </div>
                    </div>
                    <div className="space-y-4 pl-16">
                        <div className="flex items-center justify-between">
                            <span className="text-foreground">Email Notifications</span>
                            <button
                                onClick={() => setNotifications(prev => ({ ...prev, email: !prev.email }))}
                                className={`relative h-6 w-11 rounded-full transition-colors ${notifications.email ? 'bg-primary' : 'bg-secondary'}`}
                            >
                                <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${notifications.email ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-foreground">Push Notifications</span>
                            <button
                                onClick={() => setNotifications(prev => ({ ...prev, push: !prev.push }))}
                                className={`relative h-6 w-11 rounded-full transition-colors ${notifications.push ? 'bg-primary' : 'bg-secondary'}`}
                            >
                                <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${notifications.push ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Appearance */}
                <div className="rounded-2xl border border-border bg-card p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="rounded-lg bg-purple-500/10 p-3 text-purple-600">
                            <Palette className="h-6 w-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-foreground">Appearance</h2>
                            <p className="text-sm text-muted-foreground">Customize the look and feel</p>
                        </div>
                    </div>
                    <div className="space-y-4 pl-16">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-foreground">Dark Mode</span>
                                {theme === 'dark' ? <Moon className="h-4 w-4 text-muted-foreground" /> : <Sun className="h-4 w-4 text-muted-foreground" />}
                            </div>
                            <button
                                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                                className={`relative h-6 w-11 rounded-full transition-colors ${theme === 'dark' ? 'bg-primary' : 'bg-secondary'}`}
                            >
                                <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${theme === 'dark' ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
