import { Suspense } from "react";
import { ChatLayout } from "@/components/messages/ChatLayout";
import { Loader2 } from "lucide-react";

export default function MessagesPage() {
    return (
        <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
                    <p className="text-sm text-muted-foreground mt-1">Chat with your team members and colleagues in real time</p>
                </div>
            </div>
            <Suspense fallback={
                <div className="flex h-[calc(100vh-10rem)] min-h-[500px] items-center justify-center rounded-2xl border border-border bg-card">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
            }>
                <ChatLayout />
            </Suspense>
        </div>
    );
}
