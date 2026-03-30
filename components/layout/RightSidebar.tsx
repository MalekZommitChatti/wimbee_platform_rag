"use client";

import { Calendar, Clock, FileText, Users, ExternalLink, Gift } from "lucide-react";
import Link from "next/link";

export function RightSidebar() {
    return (
        <aside className="hidden xl:flex flex-col w-80 fixed right-0 top-16 bottom-0 overflow-y-auto p-4 border-l border-border bg-card/50 backdrop-blur-sm">

            {/* Quick Access Widget */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-muted-foreground">Quick Access</h3>
                </div>
                <div className="grid grid-cols-3 gap-2">
                    <QuickAccessItem icon={Calendar} label="Calendar" href="/calendar" />
                    <QuickAccessItem icon={FileText} label="Apply Leave" href="/leave/apply" />
                    <QuickAccessItem icon={Clock} label="Time Sheet" href="/time-tracking" />
                </div>
            </div>

            {/* Employees on Leave */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-muted-foreground">On Leave Today</h3>
                </div>
                <div className="space-y-3">
                    <div className="text-xs text-muted-foreground italic">No employees on leave today.</div>
                </div>
            </div>

            {/* Latest News */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-muted-foreground">Latest News</h3>
                </div>
                <div className="space-y-3">
                    <div className="text-xs text-muted-foreground italic">No news updates.</div>
                </div>
            </div>

        </aside>
    );
}

function QuickAccessItem({ icon: Icon, label, href }: { icon: any, label: string, href: string }) {
    return (
        <Link href={href} className="flex flex-col items-center justify-center p-2 rounded-lg hover:bg-accent transition-colors text-center">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center mb-2 text-primary">
                <Icon className="h-5 w-5" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
        </Link>
    );
}

function LeaveItem({ name, type }: { name: string, type: string }) {
    return (
        <div className="flex items-center space-x-3">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold">
                {name.charAt(0)}
            </div>
            <div>
                <p className="text-sm font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">{type}</p>
            </div>
        </div>
    );
}

function NewsItem({ title, date }: { title: string, date: string }) {
    return (
        <div className="group cursor-pointer">
            <p className="text-sm font-medium group-hover:text-primary transition-colors">{title}</p>
            <p className="text-xs text-muted-foreground">{date}</p>
        </div>
    );
}
