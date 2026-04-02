import { ChatLayout } from "@/components/messages/ChatLayout";

export default function MessagesPage() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
                    <p className="text-muted-foreground">Chat with your team members and colleagues</p>
                </div>
            </div>
            <ChatLayout />
        </div>
    );
}
