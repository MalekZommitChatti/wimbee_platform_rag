"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { UserPlus, Mail, Users } from "lucide-react";
import { userService } from "@/services/UserService";
import { User } from "@/types/types";

export default function NetworkPage() {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadUsers = async () => {
            try {
                const loadedUsers = await userService.getAllUsers();
                setUsers(loadedUsers);
            } catch (error) {
                console.error("Failed to load users:", error);
            } finally {
                setLoading(false);
            }
        };
        loadUsers();
    }, []);

    return (
        <div className="px-6 py-8 space-y-8 max-w-6xl mx-auto">
            {/* Page Header */}
            <div className="pb-6 border-b border-border">
                <div className="flex items-start justify-between">
                    <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-medium text-muted-foreground border border-accent/20 mb-1">
                            <Users className="h-3.5 w-3.5" />
                            {loading ? "—" : `${users.length} member${users.length !== 1 ? "s" : ""}`}
                        </span>
                        <h1 className="text-4xl font-bold tracking-tight text-foreground leading-tight">
                            My Network
                        </h1>
                        <p className="text-base text-muted-foreground max-w-xl leading-relaxed">
                            Connect with your colleagues and build your professional network.
                        </p>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
                    <span className="text-sm">Loading your network...</span>
                </div>
            ) : users.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 text-muted-foreground">
                    <Users className="h-10 w-10 opacity-30" />
                    <p className="text-sm font-medium">No colleagues found yet.</p>
                    <p className="text-xs opacity-70">Check back later as your team grows.</p>
                </div>
            ) : (
                <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {users.map((user) => (
                        <div
                            key={user.id}
                            className="group relative rounded-2xl border border-border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:shadow-lg hover:border-accent/40 hover:-translate-y-0.5"
                        >
                            {/* Avatar with subtle glow on hover */}
                            <div className="relative mx-auto mb-4 h-20 w-20">
                                <div className="absolute inset-0 rounded-full bg-gradient-to-br from-accent/30 to-transparent opacity-0 group-hover:opacity-100 scale-110 transition-opacity duration-300 blur-md" />
                                <div className="relative h-20 w-20 overflow-hidden rounded-full border-2 border-border group-hover:border-accent/50 bg-secondary transition-colors duration-300">
                                    <img
                                        src={user.avatar}
                                        alt={user.name}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                            </div>

                            <h3 className="text-base font-semibold text-foreground leading-tight">{user.name}</h3>
                            <p className="mt-1 text-sm text-muted-foreground font-medium">{user.jobTitle}</p>

                            <div className="mt-5 flex justify-center gap-2.5">
                                <Link
                                    href={`/messages?user=${user.id}`}
                                    className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary transition-all duration-200 hover:bg-primary/20 hover:scale-[1.02]"
                                >
                                    <Mail className="h-3.5 w-3.5" />
                                    Message
                                </Link>
                                <button className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition-all duration-200 hover:bg-secondary hover:scale-[1.02]">
                                    <UserPlus className="h-3.5 w-3.5" />
                                    Connect
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
