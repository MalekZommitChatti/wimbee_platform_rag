"use client";

import { useState } from "react";
import { ChatSidebar } from "./ChatSidebar";
import { ChatWindow } from "./ChatWindow";

export function ChatLayout() {
    const [conversations, setConversations] = useState<any[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const activeConversation = conversations.find(c => c.id === selectedId);

    const handleSendMessage = (content: string) => {
        if (selectedId === null) return;
        setConversations(prev => prev.map(conv => {
            if (conv.id === selectedId) {
                return {
                    ...conv,
                    lastMessage: content,
                    time: "Just now",
                    messages: [
                        ...conv.messages,
                        {
                            id: Date.now(),
                            content,
                            sender: 'me' as const,
                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        }
                    ]
                };
            }
            return conv;
        }));
    };

    const handleSelectConversation = (id: number) => {
        setSelectedId(id);
        setConversations(prev => prev.map(conv =>
            conv.id === id ? { ...conv, unread: 0 } : conv
        ));
    };

    return (
        <div className="flex h-[calc(100vh-8rem)] bg-card rounded-xl shadow-sm border border-border overflow-hidden">
            <div className="w-80 border-r border-border hidden md:block">
                <ChatSidebar
                    conversations={conversations}
                    selectedId={selectedId}
                    onSelect={handleSelectConversation}
                />
            </div>
            <div className="flex-1">
                {activeConversation ? (
                    <ChatWindow
                        user={{
                            name: activeConversation.user,
                            avatar: activeConversation.avatar,
                            status: activeConversation.status
                        }}
                        messages={activeConversation.messages}
                        onSendMessage={handleSendMessage}
                    />
                ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                        Select a conversation to start chatting
                    </div>
                )}
            </div>
        </div>
    );
}
