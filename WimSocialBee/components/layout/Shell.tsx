"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { RightSidebar } from "./RightSidebar";
import { PresenceHeartbeat } from "@/components/auth/PresenceHeartbeat";

export function Shell({ children }: { children: React.ReactNode }) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const pathname = usePathname();

    const isAuthPage = pathname === "/login";
    const isAssistantPage = pathname === "/ai-tools/assistant";

    if (isAuthPage) {
        return <div className="min-h-screen bg-background">{children}</div>;
    }

    return (
        <div className="min-h-screen bg-background overflow-hidden">
            <PresenceHeartbeat />
            <Sidebar
                mobileMenuOpen={mobileMenuOpen}
                setMobileMenuOpen={setMobileMenuOpen}
            />
            <Header
                mobileMenuOpen={mobileMenuOpen}
                setMobileMenuOpen={setMobileMenuOpen}
            />
            <main className={`lg:ml-64 ${isAssistantPage ? "" : "xl:mr-80"} h-screen pt-16 transition-all duration-300 overflow-y-auto`}>
                <div className="w-full min-h-full">
                    {children}
                </div>
            </main>
            {!isAssistantPage && <RightSidebar />}
        </div>
    );
}
