"use client";

import { useState, useRef, useEffect } from "react";
import { Send, ArrowLeft, Check, CheckCheck, Sparkles } from "lucide-react";
import { DirectMessageItem } from "@/services/ChatService";

interface PartnerInfo {
    id: string;
    name: string;
    avatar: string;
    role?: string;
    isOnline: boolean;
    lastActive?: string | null;
    isTyping: boolean;
}

interface ChatWindowProps {
    partner: PartnerInfo;
    messages: DirectMessageItem[];
    currentUserId?: string;
    onSendMessage: (content: string) => void;
    onTyping: (isTyping: boolean) => void;
    onBack?: () => void;
}

export function ChatWindow({
    partner,
    messages,
    currentUserId,
    onSendMessage,
    onTyping,
    onBack
}: ChatWindowProps) {
    const [inputMessage, setInputMessage] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, partner.isTyping]);

    const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const text = e.target.value;
        setInputMessage(text);

        // Broadcast typing indicator
        onTyping(true);
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
            onTyping(false);
        }, 2500);
    };

    const handleSend = () => {
        const trimmed = inputMessage.trim();
        if (!trimmed) return;

        onSendMessage(trimmed);
        setInputMessage("");
        onTyping(false);
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        // Reset textarea height
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const formatMessageTime = (timeString: string) => {
        try {
            const date = new Date(timeString);
            return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        } catch {
            return "";
        }
    };

    return (
        <div className="flex flex-col h-full bg-card">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/80 backdrop-blur-sm z-10">
                <div className="flex items-center gap-3">
                    {onBack && (
                        <button
                            onClick={onBack}
                            className="md:hidden rounded-xl p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                    )}

                    <div className="relative">
                        <img
                            src={partner.avatar}
                            alt={partner.name}
                            className="w-10 h-10 rounded-full object-cover border border-border bg-secondary"
                        />
                        {partner.isOnline && (
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-card ring-1 ring-black/5" />
                        )}
                    </div>

                    <div>
                        <h3 className="font-semibold text-sm text-foreground leading-tight">{partner.name}</h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                            {partner.isTyping ? (
                                <span className="text-primary font-medium flex items-center gap-1">
                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                                    typing...
                                </span>
                            ) : partner.isOnline ? (
                                <span className="text-green-500 font-medium">🟢 Online</span>
                            ) : partner.lastActive ? (
                                <span>Last active {partner.lastActive.replace(/^Active\s+/i, "")}</span>
                            ) : null}
                            {partner.role && <span className="text-muted-foreground/60">{partner.isOnline || partner.lastActive ? " · " : ""}{partner.role}</span>}
                        </p>
                    </div>
                </div>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-background/30">
                {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center p-6 text-muted-foreground">
                        <div className="rounded-full bg-secondary/80 p-4 mb-3">
                            <Sparkles className="w-6 h-6 text-primary opacity-60" />
                        </div>
                        <p className="text-sm font-semibold text-foreground">Say hello to {partner.name}!</p>
                        <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                            This is the beginning of your private 1-to-1 conversation.
                        </p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMe = msg.senderId === currentUserId;

                        return (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                            >
                                <div
                                    className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm text-sm break-words whitespace-pre-line leading-relaxed ${
                                        isMe
                                            ? "bg-primary text-primary-foreground rounded-br-xs"
                                            : "bg-secondary text-secondary-foreground border border-border/50 rounded-bl-xs"
                                    }`}
                                >
                                    <p>{msg.content}</p>
                                </div>

                                <div className={`flex items-center gap-1.5 mt-1 px-1 text-[10px] text-muted-foreground ${isMe ? "justify-end" : "justify-start"}`}>
                                    <span>{formatMessageTime(msg.createdAt)}</span>
                                    {isMe && (
                                        <span className="flex items-center gap-0.5 font-medium" title={msg.read ? "Read" : "Sent"}>
                                            {msg.read ? (
                                                <>
                                                    <CheckCheck className="w-3.5 h-3.5 text-blue-500 inline" />
                                                    <span className="text-blue-500 font-semibold">Read</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Check className="w-3.5 h-3.5 text-muted-foreground inline" />
                                                    <span>Sent</span>
                                                </>
                                            )}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}

                {/* Real-time typing bubble */}
                {partner.isTyping && (
                    <div className="flex items-center gap-2 text-muted-foreground animate-in fade-in slide-in-from-bottom-1">
                        <div className="bg-secondary px-3.5 py-2 rounded-2xl rounded-bl-xs border border-border/50 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                        </div>
                        <span className="text-[11px] italic">{partner.name} is typing...</span>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 sm:p-4 border-t border-border bg-card">
                <div className="flex items-end gap-2 max-w-4xl mx-auto">
                    <textarea
                        ref={textareaRef}
                        value={inputMessage}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyDown}
                        placeholder={`Message ${partner.name}... (Press Enter to send)`}
                        rows={1}
                        className="flex-1 bg-secondary/70 text-foreground rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-muted-foreground resize-none max-h-32 min-h-[42px]"
                    />
                    <button
                        type="button"
                        onClick={handleSend}
                        disabled={!inputMessage.trim()}
                        className="rounded-2xl bg-primary p-2.5 text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm flex-shrink-0"
                        title="Send message (Enter)"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}
