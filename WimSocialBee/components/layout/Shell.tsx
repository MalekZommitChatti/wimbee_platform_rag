"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { RightSidebar } from "./RightSidebar";

export function Shell({ children }: { children: React.ReactNode }) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const pathname = usePathname();

    const isAuthPage = pathname === "/login";
    const isAssistantPage = pathname === "/ai-tools/assistant";

    if (isAuthPage) {
        return <div className="min-h-screen bg-background">{children}</div>;
    }

    return (
        <div className="min-h-screen bg-background">
            <Sidebar
                mobileMenuOpen={mobileMenuOpen}
                setMobileMenuOpen={setMobileMenuOpen}
            />
            <Header
                mobileMenuOpen={mobileMenuOpen}
                setMobileMenuOpen={setMobileMenuOpen}
            />
            <main className={`lg:ml-64 ${isAssistantPage ? "" : "xl:mr-80"} min-h-[calc(100vh-64px)] p-0 pt-16 lg:pt-16 transition-all duration-300`}>
                <div className={`${isAssistantPage ? "w-full h-[calc(100vh-64px)]" : "mx-auto max-w-5xl p-4 sm:p-6"}`}>
                    {children}
                </div>
            </main>
            {!isAssistantPage && <RightSidebar />}
        </div>
    );
}

