"use client";

import { SessionProvider } from "next-auth/react";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/theme-provider";
import { FCMNotificationHandler } from "@/components/notifications/FCMNotificationHandler";

export function Providers({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <SessionProvider>
            <AuthProvider>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                >
                    <FCMNotificationHandler />
                    {children}
                </ThemeProvider>
            </AuthProvider>
        </SessionProvider>
    );
}