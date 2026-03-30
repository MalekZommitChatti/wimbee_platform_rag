"use client";

import { useState } from "react";
import { Send, Bot, User, RefreshCw, Copy, ThumbsUp, ThumbsDown } from "lucide-react";

const MOCK_MESSAGES = [
    {
        id: 1,
        role: "assistant",
        content: "Hello! I'm your WimSocialBee AI assistant. How can I help you be more productive today?",
    },
];

export function ChatInterface() {
    const [messages, setMessages] = useState(MOCK_MESSAGES);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMessage = {
            id: messages.length + 1,
            role: "user",
            content: input,
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        setIsLoading(true);

        try {
            const response = await fetch("/api/ai/generate", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ message: userMessage.content }),
            });

            if (!response.ok) {
                throw new Error("Failed to generate response");
            }

            const data = await response.json();

            const aiMessage = {
                id: messages.length + 2,
                role: "assistant", // Type assertion might be needed if types are strict
                content: data.response,
            };

            setMessages((prev) => [...prev, aiMessage]);
        } catch (error) {
            console.error("Error calling AI API:", error);
            const errorMessage = {
                id: messages.length + 2,
                role: "assistant",
                content: "Sorry, I encountered an error while processing your request. Please try again.",
            };
            setMessages((prev) => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex h-[calc(100vh-140px)] flex-col rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="border-b border-border bg-secondary/30 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 text-white shadow-md shadow-blue-500/20">
                        <Bot className="h-6 w-6" />
                    </div>
                    <div>
                        <h2 className="font-semibold text-foreground">Smart Assistant</h2>
                        <p className="text-xs text-muted-foreground">Powered by WimAI</p>
                    </div>
                </div>
                <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors" title="Clear Chat">
                    <RefreshCw className="h-5 w-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {messages.map((message) => (
                    <div
                        key={message.id}
                        className={`flex gap-4 ${message.role === "user" ? "flex-row-reverse" : ""
                            }`}
                    >
                        <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${message.role === "user"
                                ? "bg-secondary border-border"
                                : "bg-blue-500 text-white border-transparent"
                                }`}
                        >
                            {message.role === "user" ? (
                                <User className="h-5 w-5 text-muted-foreground" />
                            ) : (
                                <Bot className="h-5 w-5" />
                            )}
                        </div>
                        <div
                            className={`group relative max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === "user"
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary/50 text-foreground border border-border"
                                }`}
                        >
                            <p className="whitespace-pre-wrap">{message.content}</p>

                            {message.role === "assistant" && (
                                <div className="absolute -bottom-6 left-0 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                                    <button className="rounded p-1 text-muted-foreground hover:text-foreground">
                                        <Copy className="h-3.5 w-3.5" />
                                    </button>
                                    <button className="rounded p-1 text-muted-foreground hover:text-foreground">
                                        <ThumbsUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button className="rounded p-1 text-muted-foreground hover:text-foreground">
                                        <ThumbsDown className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white">
                            <Bot className="h-5 w-5" />
                        </div>
                        <div className="flex items-center gap-1 rounded-2xl bg-secondary/50 px-4 py-3 border border-border">
                            <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50"></span>
                            <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50 delay-75"></span>
                            <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50 delay-150"></span>
                        </div>
                    </div>
                )}
            </div>

            <div className="border-t border-border bg-card p-4">
                <form onSubmit={handleSubmit} className="relative mx-auto max-w-3xl">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask anything..."
                        className="w-full rounded-xl border border-border bg-secondary/30 py-3 pl-4 pr-12 text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                        type="submit"
                        disabled={!input.trim() || isLoading}
                        className="absolute right-2 top-1.5 rounded-lg bg-primary p-1.5 text-primary-foreground transition-all hover:bg-blue-600 disabled:opacity-50 disabled:hover:bg-primary"
                    >
                        <Send className="h-5 w-5" />
                    </button>
                </form>
                <p className="mt-2 text-center text-xs text-muted-foreground">
                    AI can make mistakes. Please verify important information.
                </p>
            </div>
        </div>
    );
}
