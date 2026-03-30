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
            <main className="lg:ml-64 xl:mr-80 min-h-[calc(100vh-64px)] p-4 sm:p-6 pt-20 lg:pt-20 transition-all duration-300">
                <div className="mx-auto max-w-5xl">
                    {children}
                </div>
            </main>
            <RightSidebar />
        </div>
    );
}

