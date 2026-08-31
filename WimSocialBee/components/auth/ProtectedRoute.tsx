"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
    children: React.ReactNode;
    requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
    const { currentUser, status, isAdmin } = useAuth();
    const router = useRouter();

    useEffect(() => {
        // Wait until NextAuth session finishes loading
        if (status === "loading") return;

        // If genuinely unauthenticated, redirect to login
        if (status === "unauthenticated") {
            router.push("/login");
            return;
        }

        // If authenticated but user profile is still being populated, wait
        if (!currentUser) return;

        // If admin required and user is authenticated but not an admin, redirect to forbidden
        if (requireAdmin && !isAdmin()) {
            router.push("/forbidden");
            return;
        }
    }, [status, requireAdmin, router, currentUser, isAdmin]);

    if (status === "loading" || (status === "authenticated" && !currentUser)) {
        return (
            <div className="flex min-h-[300px] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
        );
    }

    if (status === "unauthenticated") {
        return null;
    }

    if (requireAdmin && !isAdmin()) {
        return null;
    }

    return <>{children}</>;
}
