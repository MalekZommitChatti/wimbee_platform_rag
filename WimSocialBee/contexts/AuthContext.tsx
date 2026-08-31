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
        if (status === "authenticated" && session?.user?.email) {
            const sessionUser = session.user as any;
            // Set directly from verified session payload for instantaneous availability
            setLocalUser({
                id: sessionUser.id || sessionUser.email || "user-id",
                email: sessionUser.email || "",
                name: sessionUser.name || "",
                role: sessionUser.role === "admin" ? "admin" : "user",
                category: sessionUser.category || "Public",
                jobTitle: sessionUser.jobTitle || "Team Member",
                avatar: sessionUser.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${sessionUser.email}`,
            });
        } else if (status === "unauthenticated") {
            setLocalUser(null);
        }
    }, [status, session?.user?.email]);

    const isAdmin = useCallback(() => localUser?.role === "admin", [localUser]);

    const isAuthenticated = useCallback(() => !!localUser, [localUser]);

    const logout = useCallback(() => {
        signOut({ callbackUrl: "/login" });
    }, []);

    const updateProfile = useCallback((updates: Partial<User>) => {
        setLocalUser(prev => prev ? { ...prev, ...updates } : null);
    }, []);

    const value = useMemo(() => ({
        currentUser: localUser,
        status: status as "loading" | "authenticated" | "unauthenticated",
        isAdmin,
        isAuthenticated,
        logout,
        updateProfile,
        refreshUser,
    }), [localUser, status, isAdmin, isAuthenticated, logout, updateProfile, refreshUser]);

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
