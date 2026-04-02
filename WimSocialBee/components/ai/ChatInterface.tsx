"use client";

import { useState, useRef, useEffect } from "react";
import { 
    Send, 
    Bot, 
    User, 
    RefreshCw, 
    Copy, 
    ThumbsUp, 
    ThumbsDown, 
    Sparkles, 
    Plus, 
    Wrench, 
    Mic, 
    Image as ImageIcon, 
    Music, 
    PenTool, 
    GraduationCap, 
    Sun,
    ChevronDown,
    Zap,
    Share2,
    MoreHorizontal,
    Search,
    MessageSquarePlus
} from "lucide-react";
import { useSession } from "next-auth/react";
import { getChatHistory, clearChatHistory } from "@/actions/chat";

const SUGGESTIONS = [
    { label: "Créer une image", icon: ImageIcon, color: "text-blue-400" },
    { label: "Créer de la musique", icon: Music, color: "text-pink-400" },
    { label: "Rédiger", icon: PenTool, color: "text-orange-400" },
    { label: "Aide-moi à apprendre", icon: GraduationCap, color: "text-green-400" },
];

export function ChatInterface() {
    const { data: session } = useSession();
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isHistoryLoading, setIsHistoryLoading] = useState(true);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const userName = session?.user?.name?.split(" ")[0] || "";

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading]);

    // Load History
    useEffect(() => {
        const loadHistory = async () => {
            try {
                setIsHistoryLoading(true);
                const history = await getChatHistory();
                if (history && history.length > 0) {
                    const mappedMessages = history.map((msg, index) => ({
                        id: index + 1,
                        role: msg.role === "model" ? "assistant" : "user",
                        content: msg.content
                    }));
                    setMessages(mappedMessages);
                }
            } catch (error) {
                console.error("Failed to load chat history:", error);
            } finally {
                setIsHistoryLoading(false);
            }
        };

        if (session?.user) {
            loadHistory();
        }
    }, [session]);

    // Auto-grow textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
        }
    }, [input]);

    const handleSubmit = async (e?: React.FormEvent, searchInput?: string) => {
        if (e) e.preventDefault();
        const finalInput = searchInput || input;
        if (!finalInput.trim()) return;

        const userMessage = {
            id: Date.now(),
            role: "user",
            content: finalInput,
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        
        // Reset textarea height
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
        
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
                id: Date.now() + 1,
                role: "assistant",
                content: data.response,
                sources: data.sources || []
            };

            setMessages((prev) => [...prev, aiMessage]);
        } catch (error) {
            console.error("Error calling AI API:", error);
            const errorMessage = {
                id: Date.now() + 2,
                role: "assistant",
                content: "Sorry, I encountered an error while processing your request. Please try again.",
            };
            setMessages((prev) => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSuggestionClick = (label: string) => {
        handleSubmit(undefined, label);
    };

    const isLandingState = !isHistoryLoading && messages.length === 0;

    return (
        <div className="flex h-full w-full flex-col bg-[#0a0a0a] text-foreground overflow-hidden relative font-sans">
            {/* Header Title Placement */}
            <div className="absolute top-0 left-0 right-0 h-16 flex items-center justify-between px-6 pointer-events-none z-10 transition-opacity duration-500 border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md">
                <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-blue-500" />
                    <span className="font-semibold text-white/90">Assistant Wimbee</span>
                </div>
                {!isLandingState && (
                    <span className="text-xs md:text-sm font-semibold text-muted-foreground/50 tracking-wider absolute left-1/2 transform -translate-x-1/2 hidden md:block">
                        Prêt à vous aider
                    </span>
                )}
                
                {/* PROMINENT NEW CHAT BUTTON */}
                <button 
                    onClick={() => clearChatHistory().then(() => setMessages([]))}
                    className="pointer-events-auto flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-full shadow-lg transition-all active:scale-95"
                >
                    <MessageSquarePlus className="h-4 w-4" />
                    <span className="hidden sm:inline">Nouveau Chat</span>
                </button>
            </div>

            <div className={`flex-1 overflow-y-auto px-4 md:px-6 pt-16 pb-40 space-y-12 scroll-smooth ${isLandingState ? 'flex flex-col items-center justify-center pt-0 pb-0' : 'flex flex-col items-center'}`}>
                {isLandingState ? (
                    <div className="w-full max-w-4xl px-4 animate-in fade-in slide-in-from-bottom-8 duration-1000">
                        <div className="text-center space-y-6 mb-16">
                            <div className="inline-flex items-center gap-3 text-3xl md:text-5xl font-medium tracking-tight">
                                <Sparkles className="h-10 w-10 text-blue-500 animate-pulse" />
                                <span className="bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent font-bold">
                                    Bonjour {userName}
                                </span>
                            </div>
                            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white/95">
                                Par où commencer ?
                            </h1>
                        </div>

                        {/* Suggestions Bar */}
                        <div className="flex flex-wrap items-center justify-center gap-4 mb-20 drop-shadow-2xl">
                            {SUGGESTIONS.map((s) => (
                                <button
                                    key={s.label}
                                    onClick={() => handleSuggestionClick(s.label)}
                                    className="group flex items-center gap-3 px-8 py-4 rounded-full bg-[#1e1f20]/50 border border-white/5 hover:bg-[#1e1f20] hover:border-white/10 transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg"
                                >
                                    <s.icon className={`h-5 w-5 ${s.color}`} />
                                    <span className="text-base font-semibold text-muted-foreground group-hover:text-white transition-colors">{s.label}</span>
                                </button>
                            ))}
                            <button 
                                onClick={() => handleSubmit(undefined, "Donne du peps à ma journée")}
                                className="flex items-center gap-3 px-8 py-4 rounded-full bg-[#1e1f20]/50 border border-white/5 hover:bg-[#1e1f20] hover:border-white/10 transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg">
                                <Sun className="h-5 w-5 text-yellow-500" />
                                <span className="text-base font-semibold text-muted-foreground hover:text-white transition-colors tracking-tight">Donne du peps</span>
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="max-w-4xl w-full space-y-12 pb-10">
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={`flex flex-col gap-3 w-full animate-in fade-in slide-in-from-bottom-6 duration-700 ${message.role === "user" ? "items-end" : "items-start"}`}
                            >
                                {message.role === "assistant" && (
                                    <div className="flex gap-6 w-full group">
                                        <div className="flex-shrink-0 mt-2">
                                            <Sparkles className="h-6 w-6 text-blue-400 drop-shadow-[0_0_8px_rgba(96,165,250,0.5)]" />
                                        </div>
                                        <div className="flex-1 space-y-4">
                                            <div className="text-[18px] md:text-[20px] leading-[1.8] text-white/90 font-normal whitespace-pre-wrap selection:bg-blue-500/30 font-sans tracking-snug">
                                                {message.content}
                                            </div>

                                            {/* Sources Section */}
                                            {message.sources && message.sources.length > 0 && (
                                                <div className="flex flex-wrap gap-2 pt-2 animate-in fade-in slide-in-from-top-2 duration-500">
                                                    {message.sources.map((src: string, idx: number) => (
                                                        <div key={idx} className="flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[12px] md:text-[13px] text-muted-foreground/80 hover:bg-white/10 transition-colors">
                                                            <PenTool className="h-3 w-3 text-blue-400" />
                                                            {src}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            
                                            {/* AI Actions */}
                                            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-[-10px]">
                                                <button className="p-2.5 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                                    <ThumbsUp className="h-4.5 w-4.5" />
                                                </button>
                                                <button className="p-2.5 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                                    <ThumbsDown className="h-4.5 w-4.5" />
                                                </button>
                                                <button className="p-2.5 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                                    <Search className="h-4.5 w-4.5" />
                                                </button>
                                                <button className="p-2.5 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                                    <Copy className="h-4.5 w-4.5" />
                                                </button>
                                                <button className="p-2.5 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                                    <MoreHorizontal className="h-4.5 w-4.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {message.role === "user" && (
                                    <div className="bg-blue-600 text-white px-6 py-3 rounded-2xl md:rounded-[2rem] max-w-[90%] md:max-w-[85%] text-[15px] md:text-[17px] shadow-lg leading-relaxed">
                                        {message.content}
                                    </div>
                                )}
                            </div>
                        ))}
                        
                        {isLoading && (
                            <div className="flex gap-6 w-full animate-pulse">
                                <div className="flex-shrink-0 mt-2">
                                    <Sparkles className="h-6 w-6 text-blue-400 opacity-50" />
                                </div>
                                <div className="space-y-4 flex-1">
                                    <div className="h-5 bg-white/5 rounded-full w-5/6"></div>
                                    <div className="h-5 bg-white/5 rounded-full w-4/6"></div>
                                    <div className="h-5 bg-white/5 rounded-full w-3/6"></div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            {/* Fixed Bottom Central Input Area */}
            <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10 pointer-events-none">
                <div className="max-w-4xl mx-auto pointer-events-auto relative">
                    {/* Shadow/Glow effect behind input */}
                    <div className="absolute inset-x-0 -top-20 h-20 bg-gradient-to-t from-[#0a0a0a] to-transparent pointer-events-none"></div>
                    
                    <div className="relative group">
                        <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500/10 to-purple-600/10 rounded-[2.2rem] blur-xl opacity-0 group-focus-within:opacity-100 transition duration-1000"></div>
                        <div className="relative flex flex-col rounded-[2rem] bg-[#1e1f20]/95 backdrop-blur-3xl border border-white/10 p-5 shadow-2xl transition-all duration-500 focus-within:bg-[#282a2d] focus-within:border-white/20">
                            <textarea
                                ref={textareaRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Posez une question à Wimbee..."
                                className="w-full bg-transparent px-4 py-2 text-base md:text-xl text-white border-none focus:ring-0 placeholder:text-muted-foreground/40 resize-none min-h-[44px] overflow-y-auto leading-relaxed scrollbar-hide focus:outline-none"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSubmit();
                                    }
                                }}
                            />
                            <div className="flex items-center justify-between mt-3 px-2">
                                <div className="flex items-center gap-2">
                                    <button type="button" className="p-2 md:p-3 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                        <Plus className="h-5 w-5 md:h-5.5 md:w-5.5" />
                                    </button>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="hidden md:flex items-center gap-2 px-4 py-2 text-sm font-semibold text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full cursor-pointer transition-all tracking-wide">
                                        Rapide
                                        <ChevronDown className="h-4 w-4 md:h-4.5 md:w-4.5" />
                                    </div>
                                    <button type="button" className="p-2 md:p-3 text-muted-foreground/60 hover:text-white hover:bg-white/5 rounded-full transition-all">
                                        <Mic className="h-5 w-5 md:h-5.5 md:w-5.5" />
                                    </button>
                                    <button 
                                        onClick={() => handleSubmit()}
                                        disabled={!input.trim() || isLoading}
                                        className={`p-3 rounded-full transition-all transform active:scale-90 shadow-2xl ${input.trim() ? 'text-blue-400 hover:text-blue-300 hover:bg-blue-400/10' : 'text-muted-foreground/20'}`}
                                    >
                                        <Send className="h-6 w-6" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    {/* Bottom disclaimer */}
                    <div className="mt-4 text-center">
                        <p className="text-[11px] text-muted-foreground/30 font-semibold uppercase tracking-[0.1em] selection:bg-transparent">
                            Wimbee peut faire des erreurs • Vérifiez les informations
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
