"use client";

import { useState, useEffect } from "react";
import { UserPlus, Mail } from "lucide-react";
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
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">My Network</h1>
                    <p className="mt-2 text-muted-foreground">Connect with your colleagues and build your professional network.</p>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20 text-muted-foreground">
                    Loading network...
                </div>
            ) : users.length === 0 ? (
                <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 text-muted-foreground">
                    No colleagues found yet.
                </div>
            ) : (
                <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {users.map((user) => (
                        <div key={user.id} className="rounded-2xl border border-border bg-card p-6 text-center shadow-sm transition-all hover:shadow-md">
                            <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-full border-2 border-border bg-secondary">
                                <img
                                    src={user.avatar}
                                    alt={user.name}
                                    className="h-full w-full object-cover"
                                />
                            </div>
                            <h3 className="text-lg font-semibold text-foreground">{user.name}</h3>
                            <p className="text-sm text-muted-foreground">{user.jobTitle}</p>

                            <div className="mt-6 flex justify-center gap-3">
                                <button
                                    onClick={() => alert("Messaging feature coming soon!")}
                                    className="flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
                                >
                                    <Mail className="h-4 w-4" />
                                    Message
                                </button>
                                <button className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary">
                                    <UserPlus className="h-4 w-4" />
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
