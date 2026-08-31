"use client";

import { useState, useEffect, useCallback, useMemo, createContext, useContext, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { getUserByEmail } from "@/actions/user";

interface User {
    id: string;
    email: string;
    name: string;
    role: "admin" | "user";
    category?: string;
    jobTitle: string;
    avatar: string;
}

interface AuthContextType {
    currentUser: User | null;
    status: "loading" | "authenticated" | "unauthenticated";
    isAdmin: () => boolean;
    isAuthenticated: () => boolean;
    logout: () => void;
    updateProfile: (updates: Partial<User>) => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession();
    const [localUser, setLocalUser] = useState<User | null>(null);

    // Use a ref to hold the current session email so refreshUser doesn't need
    // `session` as a dependency. Without this, useCallback recreates refreshUser
    // on every render (because useSession() returns a new object each time),
    // which causes the useEffect to re-fire endlessly → infinite loop.
    const sessionEmailRef = useRef<string | null>(null);
    sessionEmailRef.current = session?.user?.email ?? null;

    const refreshUser = useCallback(async () => {
        const email = sessionEmailRef.current;
        if (email) {
            try {
                const dbUser = await getUserByEmail(email);
                if (dbUser) {
                    setLocalUser(dbUser);
                }
            } catch (error) {
                console.error("Error refreshing user from DB:", error);
            }
        }
    }, []); // stable — no deps because we read email from ref

    useEffect(() => {
        if (status === "loading") return;

        if (status === "authenticated" && session?.user?.email) {
            const email = session.user.email;
            const sessionUser = session.user as any;
            const fallbackRole = ((sessionUser.role || "").toLowerCase() === "admin" || email.toLowerCase() === "admin@wimbee.com") ? "admin" : "user";
            
            // Set initial state immediately to avoid layout flicker
            setLocalUser(prev => prev || {
                id: sessionUser.id || email,
                email: email,
                name: sessionUser.name || "",
                role: fallbackRole,
                category: sessionUser.category || (email.toLowerCase() === "admin@wimbee.com" ? "Management" : "Public"),
                jobTitle: sessionUser.jobTitle || "Team Member",
                avatar: sessionUser.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
            });

            // Fetch authoritative record from DB
            getUserByEmail(email).then((dbUser) => {
                if (dbUser) {
                    setLocalUser(dbUser);
                }
            }).catch((err) => {
                console.error("[AuthContext] Error fetching DB user:", err);
            });
        } else if (status === "unauthenticated") {
            setLocalUser(null);
        }
    }, [status, session?.user?.email]);

    // Synchronously derive currentUser from session while DB lookup is underway to prevent hydration flashes or premature redirects
    const currentUser = useMemo(() => {
        if (localUser) return localUser;
        if (status === "authenticated" && session?.user?.email) {
            const email = session.user.email;
            const sessionUser = session.user as any;
            const fallbackRole = ((sessionUser.role || "").toLowerCase() === "admin" || email.toLowerCase() === "admin@wimbee.com") ? "admin" : "user";
            return {
                id: sessionUser.id || email,
                email: email,
                name: sessionUser.name || "",
                role: fallbackRole,
                category: sessionUser.category || (email.toLowerCase() === "admin@wimbee.com" ? "Management" : "Public"),
                jobTitle: sessionUser.jobTitle || "Team Member",
                avatar: sessionUser.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
            } as User;
        }
        return null;
    }, [localUser, status, session]);

    const isAdmin = useCallback(() => {
        if (currentUser) {
            return (currentUser.role || "").toLowerCase() === "admin" || currentUser.email?.toLowerCase() === "admin@wimbee.com";
        }
        if (session?.user) {
            const su = session.user as any;
            return (su.role || "").toLowerCase() === "admin" || su.email?.toLowerCase() === "admin@wimbee.com";
        }
        return false;
    }, [currentUser, session]);

    const isAuthenticated = useCallback(() => {
        return status === "authenticated" && (!!currentUser || !!session?.user?.email);
    }, [status, currentUser, session]);

    const logout = useCallback(() => {
        signOut({ callbackUrl: "/login" });
    }, []);

    const updateProfile = useCallback((updates: Partial<User>) => {
        setLocalUser(prev => prev ? { ...prev, ...updates } : null);
    }, []);

    const value = useMemo(() => ({
        currentUser,
        status: status as "loading" | "authenticated" | "unauthenticated",
        isAdmin,
        isAuthenticated,
        logout,
        updateProfile,
        refreshUser,
    }), [currentUser, status, isAdmin, isAuthenticated, logout, updateProfile, refreshUser]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
