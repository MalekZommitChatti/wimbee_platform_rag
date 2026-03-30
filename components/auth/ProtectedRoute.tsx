"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

interface ProtectedRouteProps {
    children: React.ReactNode;
    requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
    const { data: session, status } = useSession();
    const router = useRouter();

    useEffect(() => {
        if (status === "loading") return;

        if (status === "unauthenticated") {
            router.push("/login");
            return;
        }

        // TODO: Implement admin check based on session claims if needed
        // if (requireAdmin && !session?.user?.isAdmin) {
        //     router.push("/");
        // }
    }, [status, requireAdmin, router, session]);

    if (status === "loading") {
        return null; // Or a loading spinner
    }

    if (status === "unauthenticated") {
        return null;
    }

    return <>{children}</>;
}
