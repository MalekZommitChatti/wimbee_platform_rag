"use client";

import { useState, useRef, useEffect } from "react";
import {
    Send,
    Bot,
    User,
    RefreshCw,
    Copy,
    Check,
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
    Search,
    MoreHorizontal,
    MessageSquarePlus,
    PanelLeftClose,
    PanelLeftOpen,
    Trash2,
    Clock,
    Paperclip,
    Square,
    FileText,
    Folder,
    X,
} from "lucide-react";
import { useSession } from "next-auth/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getChatHistory, getChatSessions, createChatSession, deleteChatSession, saveChatMessage } from "@/actions/chat";

type BucketInfo = {
    bucket_name: string;
    display_name: string;
    collection: string;
};

const SUGGESTIONS = [
    { label: "Créer une image", icon: ImageIcon, color: "text-blue-400" },
    { label: "Créer de la musique", icon: Music, color: "text-pink-400" },
    { label: "Rédiger", icon: PenTool, color: "text-orange-400" },
    { label: "Aide-moi à apprendre", icon: GraduationCap, color: "text-green-400" },
];

// Key used to persist the user's active session across tab switches and
// Next.js navigation. Value is a session UUID or the sentinel "__new__"
// when the user intentionally started a fresh discussion.
const ACTIVE_SESSION_KEY = "wimbee_active_session_id";

function saveActiveSession(sessionId: string | null) {
    try {
        if (sessionId === null) {
            sessionStorage.setItem(ACTIVE_SESSION_KEY, "__new__");
        } else {
            sessionStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
        }
    } catch {}
}

function readActiveSession(): string | null | "__new__" {
    try {
        return sessionStorage.getItem(ACTIVE_SESSION_KEY) as any;
    } catch {
        return undefined as any;
    }
}

export function ChatInterface() {
    const { data: session } = useSession();
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [pendingAttachment, setPendingAttachment] = useState<File | null>(null);
    const [pendingBucket, setPendingBucket] = useState<string | null>(null);
    const [showBucketModal, setShowBucketModal] = useState(false);
    const [availableBuckets, setAvailableBuckets] = useState<BucketInfo[]>([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(true);
    const [sessions, setSessions] = useState<any[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    const userName = session?.user?.name?.split(" ")[0] || "";

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading]);

    // Load Sessions & restore the exact discussion the user was on.
    // Uses sessionStorage so switching tabs or triggering a next-auth token
    // refresh never silently resets a "new discussion" back to the last saved one.
    useEffect(() => {
        const initChat = async () => {
            try {
                setIsHistoryLoading(true);
                const fetchedSessions = await getChatSessions();
                setSessions(fetchedSessions);

                const saved = readActiveSession();

                if (saved === "__new__") {
                    // User explicitly started a new discussion — keep it empty.
                    setCurrentSessionId(null);
                    setMessages([]);
                } else if (saved && fetchedSessions.some((s: any) => s.id === saved)) {
                    // Restore the specific session the user was on.
                    setCurrentSessionId(saved);
                    const history = await getChatHistory(saved);
                    setMessages(history.map((msg: any, index: number) => ({
                        id: msg.id || index + 1,
                        role: (msg.role === "model" || msg.role === "assistant") ? "assistant" : "user",
                        content: msg.content,
                        sources: msg.sources || []
                    })));
                } else if (fetchedSessions.length > 0) {
                    // No saved state (first visit) — default to the latest session.
                    const latestSession = fetchedSessions[0];
                    setCurrentSessionId(latestSession.id);
                    saveActiveSession(latestSession.id);
                    const history = await getChatHistory(latestSession.id);
                    setMessages(history.map((msg: any, index: number) => ({
                        id: msg.id || index + 1,
                        role: (msg.role === "model" || msg.role === "assistant") ? "assistant" : "user",
                        content: msg.content,
                        sources: msg.sources || []
                    })));
                }
            } catch (error) {
                console.error("Failed to load chat data:", error);
            } finally {
                setIsHistoryLoading(false);
            }
        };

        if (session?.user) {
            initChat();
        }
    }, [session]);

    const handleSwitchSession = async (sessionId: string) => {
        if (!sessionId) return;
        setIsHistoryLoading(true);
        setCurrentSessionId(sessionId);
        saveActiveSession(sessionId);   // ← remember this session across tab switches
        setMessages([]); // Clear current UI while loading
        try {
            const history = await getChatHistory(sessionId);
            const mappedMessages = (history || []).map((msg: any, index: number) => ({
                id: msg.id || Date.now() + index,
                role: (msg.role === "model" || msg.role === "assistant") ? "assistant" : "user",
                content: msg.content,
                sources: msg.sources || []
            }));
            setMessages(mappedMessages);
        } catch (error) {
            console.error("Error switching session:", error);
        } finally {
            setIsHistoryLoading(false);
        }
    };

    const handleNewChat = () => {
        setCurrentSessionId(null);
        setMessages([]);
        saveActiveSession(null);  // ← saves "__new__" sentinel — survives tab switches
    };

    const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        if (!confirm("Supprimer cette discussion ?")) return;
        
        try {
            await deleteChatSession(sessionId);
            const updatedSessions = sessions.filter(s => s.id !== sessionId);
            setSessions(updatedSessions);
            if (currentSessionId === sessionId) {
                if (updatedSessions.length > 0) {
                    handleSwitchSession(updatedSessions[0].id);
                } else {
                    setCurrentSessionId(null);
                    setMessages([]);
                    saveActiveSession(null);  // back to "new" state
                }
            }
        } catch (error) {
            console.error("Error deleting session:", error);
        }
    };

    // ── Stop generation ───────────────────────────────────────────────────────
    // Aborts the in-flight fetch so the LLM stops generating mid-stream.
    // The partial answer already painted to the screen stays visible.
    const handleStop = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };

    // ── Inline PDF attachment ─────────────────────────────────────────────────
    // Stage the file + resolve its destination bucket.
    // The actual upload (Supabase + ChromaDB) happens when the user hits Send,
    // so the document is indexed and immediately available to the RAG query.
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = "";

        try {
            const res     = await fetch("/api/ai/buckets");
            const data    = await res.json();
            const buckets: BucketInfo[] = data.buckets ?? [];

            if (buckets.length === 0) {
                setMessages(prev => [...prev, {
                    id:      Date.now(),
                    role:    "assistant",
                    content: "❌ Vous n'avez accès à aucun espace de stockage. Contactez votre administrateur.",
                    sources: [],
                }]);
                return;
            }

            if (buckets.length === 1) {
                // Only one bucket — no modal needed
                setPendingAttachment(file);
                setPendingBucket(buckets[0].bucket_name);
            } else {
                // Several buckets — let the user pick before typing their query
                setPendingAttachment(file);
                setAvailableBuckets(buckets);
                setShowBucketModal(true);
            }
        } catch (err) {
            console.error("[handleFileChange] Failed to fetch buckets:", err);
        }
    };

    // ── Bucket modal: user chose where to save the document ──────────────────
    // Just record the choice — the upload itself happens inside handleSubmit,
    // after the session is ready and right before the RAG query runs.
    const handleBucketConfirm = (bucketName: string) => {
        setShowBucketModal(false);
        setAvailableBuckets([]);
        setPendingBucket(bucketName);
    };

    const handleBucketCancel = () => {
        setShowBucketModal(false);
        setAvailableBuckets([]);
        setPendingAttachment(null);
        setPendingBucket(null);
    };

    // ── PDF upload — step 3: actual upload call ───────────────────────────────
    const doUpload = async (file: File, bucketName: string) => {
        const uploadUserMsgId = Date.now();
        const uploadBotMsgId  = Date.now() + 1;

        // Show the file as a user "attachment" bubble immediately
        setMessages(prev => [...prev, {
            id:           uploadUserMsgId,
            role:         "user",
            content:      `📄 ${file.name}`,
            isFileUpload: true,
        }]);
        // Placeholder assistant bubble with processing indicator
        setMessages(prev => [...prev, {
            id:           uploadBotMsgId,
            role:         "assistant",
            content:      "",
            sources:      [],
            isProcessing: true,
        }]);

        setIsUploading(true);

        // Make sure we have a session to save messages into
        let sessionIdForUpload = currentSessionId;
        if (!sessionIdForUpload) {
            try {
                const title = `📄 ${file.name.length > 25 ? file.name.slice(0, 25) + "…" : file.name}`;
                const newSession = await createChatSession(title);
                setSessions(prev => [newSession, ...prev]);
                setCurrentSessionId(newSession.id);
                saveActiveSession(newSession.id);
                sessionIdForUpload = newSession.id;
            } catch (err) {
                console.error("Failed to create session for upload:", err);
            }
        }

        try {
            const formData = new FormData();
            formData.append("file",        file);
            formData.append("bucket_name", bucketName);

            const res    = await fetch("/api/ai/upload", { method: "POST", body: formData });
            const result = await res.json();

            if (!res.ok) throw new Error(result.error ?? "Upload failed");

            const successMsg =
                `✅ "${result.filename}" enregistré dans **${bucketName}** !\n\n` +
                `📊 ${result.pages} page${result.pages > 1 ? "s" : ""} · ` +
                `${result.chunks_indexed} passage${result.chunks_indexed > 1 ? "s" : ""} indexé${result.chunks_indexed > 1 ? "s" : ""}\n\n` +
                `Posez-moi vos questions sur ce document.`;

            setMessages(prev => prev.map(m =>
                m.id === uploadBotMsgId
                    ? { ...m, content: successMsg, isProcessing: false }
                    : m
            ));

            if (sessionIdForUpload) {
                saveChatMessage("user",      `📄 ${file.name}`, sessionIdForUpload).catch(() => {});
                saveChatMessage("assistant", successMsg,         sessionIdForUpload).catch(() => {});
            }
        } catch (err: any) {
            const errMsg = `❌ Impossible d'analyser "${file.name}" : ${err.message ?? "Erreur inconnue."}`;
            setMessages(prev => prev.map(m =>
                m.id === uploadBotMsgId
                    ? { ...m, content: errMsg, isProcessing: false }
                    : m
            ));
        } finally {
            setIsUploading(false);
        }
    };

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

        // Capture & clear both pending fields so the chip disappears
        const attachmentFile   = pendingAttachment;
        const attachmentBucket = pendingBucket;
        if (attachmentFile) { setPendingAttachment(null); setPendingBucket(null); }

        const userMessage = {
            id:             Date.now(),
            role:           "user",
            content:        finalInput,
            attachmentName: attachmentFile?.name ?? null,
        };

        setMessages(prev => [...prev, userMessage]);
        setInput("");

        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }

        setIsLoading(true);
        // Create early — before upload — so the Stop button works at every phase.
        abortControllerRef.current = new AbortController();

        try {
            let sessionIdToUse = currentSessionId;

            if (!sessionIdToUse) {
                const cleanTitle  = finalInput.trim().split('\n')[0];
                const displayTitle = cleanTitle.length > 30 ? cleanTitle.slice(0, 30) + "..." : cleanTitle;
                const newSession  = await createChatSession(displayTitle);
                setSessions(prev => [newSession, ...prev]);
                setCurrentSessionId(newSession.id);
                saveActiveSession(newSession.id);
                sessionIdToUse = newSession.id;
            }

            // Show the AI "thinking" bubble right away
            const aiMessageId = Date.now() + 1;
            setMessages(prev => [...prev, {
                id:      aiMessageId,
                role:    "assistant",
                content: "",
                sources: [],
            }]);

            // ── If there is an attached PDF, upload & index it first ───────────
            // The document is saved to Supabase and indexed into ChromaDB
            // exactly like documents uploaded through any other flow.
            // Once upload returns 200, RAG will naturally find the new document.
            if (attachmentFile && attachmentBucket) {
                setIsUploading(true);
                try {
                    const fd = new FormData();
                    fd.append("file",        attachmentFile);
                    fd.append("bucket_name", attachmentBucket);

                    const uploadRes    = await fetch("/api/ai/upload", { method: "POST", body: fd, signal: abortControllerRef.current?.signal });
                    const uploadResult = await uploadRes.json();

                    if (!uploadRes.ok) {
                        const errMsg = `❌ Impossible d'enregistrer "${attachmentFile.name}" dans **${attachmentBucket}** : ${uploadResult.error ?? "Erreur inconnue"}`;
                        setMessages(prev => prev.map(m =>
                            m.id === aiMessageId ? { ...m, content: errMsg } : m
                        ));
                        return; // stop — don't run the query
                    }
                } catch (err: any) {
                    if (err?.name === "AbortError") throw err; // let outer handler deal with user-initiated stop
                    const errMsg = `❌ Erreur lors de l'enregistrement de "${attachmentFile.name}" : ${err.message ?? "Erreur inconnue"}`;
                    setMessages(prev => prev.map(m =>
                        m.id === aiMessageId ? { ...m, content: errMsg } : m
                    ));
                    return;
                } finally {
                    setIsUploading(false);
                }
            }

            const response = await fetch("/api/ai/generate", {
                method:  "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message:   userMessage.content,
                    user_id:   session?.user?.email,
                    sessionId: sessionIdToUse,
                }),
                signal: abortControllerRef.current.signal,
            });

            if (!response.ok) throw new Error("API Error");

            const reader  = response.body?.getReader();
            const decoder = new TextDecoder();

            if (reader) {
                let buffer = "";
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';

                    for (const line of lines) {
                        if (line.trim() === '') continue;
                        try {
                            const data = JSON.parse(line);
                            if (data.type === "metadata") {
                                setMessages(prev => prev.map(m => m.id === aiMessageId ? { ...m, sources: data.sources } : m));
                            } else if (data.type === "chunk" && data.text) {
                                setMessages(prev => prev.map(m => m.id === aiMessageId ? { ...m, content: m.content + data.text } : m));
                            }
                        } catch (err) {
                            console.error("Failed to parse stream line:", line);
                        }
                    }
                }
            }

        } catch (error: any) {
            // AbortError = user clicked Stop — keep the partial answer, no error bubble
            if (error?.name === "AbortError") return;

            console.error("Error calling AI API:", error);
            setMessages(prev => [...prev, {
                id:      Date.now() + 2,
                role:    "assistant",
                content: "Désolé, une erreur s'est produite. Veuillez réessayer.",
            }]);
        } finally {
            setIsLoading(false);
            setIsUploading(false);
            abortControllerRef.current = null;
        }
    };

    // ── Source chip click → open document in a new tab ───────────────────────
    const handleSourceClick = async (src: any) => {
        const filename = typeof src === "string" ? null : src?.source;
        const folder   = typeof src === "string" ? null : src?.folder;
        if (!filename || !folder) return;

        try {
            const res  = await fetch(
                `/api/ai/document?filename=${encodeURIComponent(filename)}&folder=${encodeURIComponent(folder)}`
            );
            const data = await res.json();
            if (data.url) {
                window.open(data.url, "_blank", "noopener,noreferrer");
            } else {
                console.warn("[handleSourceClick] No URL returned:", data.error);
            }
        } catch (err) {
            console.error("[handleSourceClick] Failed to open document:", err);
        }
    };

    const handleSuggestionClick = (label: string) => {
        handleSubmit(undefined, label);
    };

    const handleCopy = (messageId: number, content: string) => {
        navigator.clipboard.writeText(content).then(() => {
            setCopiedId(messageId);
            setTimeout(() => setCopiedId(null), 2000);
        });
    };

    const isLandingState = !isHistoryLoading && messages.length === 0;

    return (
        <div className="flex h-full w-full bg-[#050505] text-foreground overflow-hidden font-sans selection:bg-blue-500/30">
            {/* Dynamic background glow */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] animate-pulse" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px] animate-pulse delay-1000" />
            </div>

            {/* Sidebar */}
            <div 
                className={`flex flex-col glass-panel transition-all duration-500 ease-in-out z-30 ${isSidebarOpen ? 'w-80' : 'w-0 opacity-0 pointer-events-none'}`}
            >
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <div className="absolute inset-0 bg-blue-500 blur-lg opacity-50 animate-glow" />
                            <Bot className="h-7 w-7 text-white relative z-10" />
                        </div>
                        <span className="font-bold text-xl tracking-tight text-white">Wimbee <span className="text-blue-400">AI</span></span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-white/10 rounded-full text-muted-foreground hover:text-white transition-all">
                        <PanelLeftClose className="h-5 w-5" />
                    </button>
                </div>
                
                <div className="p-5">
                    <button 
                        onClick={handleNewChat}
                        className="w-full group flex items-center justify-center gap-2 px-4 py-4 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white rounded-2xl transition-all duration-300 shadow-lg shadow-blue-600/20 active:scale-95"
                    >
                        <Plus className="h-5 w-5 group-hover:rotate-90 transition-transform duration-300" />
                        <span className="font-bold">Nouvelle discussion</span>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3 space-y-2 no-scrollbar pb-10">
                    <div className="px-3 py-2 text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Historique</div>
                    {sessions.map((s, index) => (
                        <div 
                            key={s.id || index}
                            onClick={() => handleSwitchSession(s.id)}
                            className={`group relative flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-all duration-300 ${currentSessionId === s.id ? 'bg-white/10 text-white shadow-inner' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
                        >
                            {currentSessionId === s.id && (
                                <div className="absolute left-0 w-1 h-6 bg-blue-500 rounded-r-full shadow-[0_0_10px_rgba(59,130,246,0.8)]" />
                            )}
                            <div className="flex items-center gap-3 overflow-hidden ml-1">
                                <Clock className={`h-4 w-4 flex-shrink-0 ${currentSessionId === s.id ? 'text-blue-400' : 'opacity-40'}`} />
                                <span className="text-sm font-semibold truncate">{s.title}</span>
                            </div>
                            <button 
                                onClick={(e) => handleDeleteSession(e, s.id)}
                                className="opacity-0 group-hover:opacity-100 p-2 hover:bg-red-500/20 hover:text-red-400 rounded-xl transition-all"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>

                <div className="p-5 border-t border-white/5 bg-black/20 backdrop-blur-md">
                    <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/5">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center text-sm font-bold text-white shadow-lg">
                            {userName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{userName}</p>
                            <p className="text-[10px] text-white/40 font-medium truncate">{session?.user?.email}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Bucket Selection Modal ──────────────────────────────────────────── */}
            {showBucketModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                        onClick={handleBucketCancel}
                    />

                    {/* Panel */}
                    <div className="relative z-10 w-full max-w-sm mx-4 bg-[#181818] border border-white/10 rounded-[2rem] shadow-2xl shadow-black/60 p-8 animate-in fade-in zoom-in-95 duration-300">
                        {/* Header */}
                        <div className="flex items-center gap-4 mb-7">
                            <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20">
                                <Folder className="h-6 w-6 text-blue-400" />
                            </div>
                            <div>
                                <h2 className="text-[17px] font-bold text-white leading-tight">
                                    Choisir un espace de stockage
                                </h2>
                                {pendingAttachment && (
                                    <p className="text-[12px] text-white/40 mt-0.5 truncate max-w-[220px]">
                                        {pendingAttachment.name.length > 36
                                            ? pendingAttachment.name.slice(0, 36) + "…"
                                            : pendingAttachment.name}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Bucket list */}
                        <div className="space-y-2.5">
                            {availableBuckets.map((bucket) => (
                                <button
                                    key={bucket.bucket_name}
                                    onClick={() => handleBucketConfirm(bucket.bucket_name)}
                                    className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl bg-white/5 border border-white/8 hover:bg-blue-500/10 hover:border-blue-500/30 transition-all duration-200 group text-left"
                                >
                                    <div className="p-2 rounded-xl bg-white/5 group-hover:bg-blue-500/15 border border-white/8 group-hover:border-blue-500/30 transition-all flex-shrink-0">
                                        <Folder className="h-4.5 w-4.5 text-white/40 group-hover:text-blue-400 transition-colors" />
                                    </div>
                                    <span className="text-[15px] font-bold text-white/60 group-hover:text-white transition-colors truncate">
                                        {bucket.display_name}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* Cancel */}
                        <button
                            onClick={handleBucketCancel}
                            className="w-full mt-5 py-3 rounded-2xl text-[13px] font-bold text-white/30 hover:text-white/60 hover:bg-white/5 transition-all"
                        >
                            Annuler
                        </button>
                    </div>
                </div>
            )}

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col relative h-full overflow-hidden z-20">
                {/* Header Title Placement */}
                <div className="absolute top-0 left-0 right-0 h-20 flex items-center justify-between px-8 z-40 bg-[#050505]/60 backdrop-blur-xl border-b border-white/5">
                    <div className="flex items-center gap-5">
                        {!isSidebarOpen && (
                            <button onClick={() => setIsSidebarOpen(true)} className="p-2.5 hover:bg-white/10 rounded-full text-muted-foreground hover:text-white transition-all bg-white/5 border border-white/10">
                                <PanelLeftOpen className="h-5 w-5" />
                            </button>
                        )}
                        <div className="flex items-center gap-3 group cursor-default">
                            <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 group-hover:border-blue-500/40 transition-all">
                                <Sparkles className="h-5 w-5 text-blue-400 animate-pulse" />
                            </div>
                            <span className="font-bold text-lg text-white/90">Assistant Wimbee</span>
                        </div>
                    </div>
                    
                    {!isLandingState && (
                        <div className="hidden md:flex items-center gap-2.5 bg-white/5 px-5 py-2 rounded-2xl border border-white/10 shadow-sm">
                            <div className="h-2 w-2 rounded-full bg-blue-500 animate-glow" />
                            <span className="text-xs font-bold text-white/60 tracking-widest uppercase">
                                {sessions.find(s => s.id === currentSessionId)?.title || "Discussion active"}
                            </span>
                        </div>
                    )}

                    <div className="flex items-center gap-2">
                         <button className="p-2.5 hover:bg-white/10 rounded-full text-muted-foreground transition-all">
                            <Wrench className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                <div className={`flex-1 overflow-y-auto px-4 md:px-10 pt-28 pb-80 space-y-12 no-scrollbar scroll-smooth flex flex-col items-center ${isLandingState ? 'justify-center min-h-full' : ''}`}>
                    {isLandingState ? (
                        <div className="w-full max-w-4xl px-4 animate-in fade-in slide-in-from-bottom-12 duration-1000 ease-out py-10">
                            <div className="text-center space-y-8 mb-16">
                                <div className="inline-flex items-center gap-4 text-4xl md:text-7xl font-bold tracking-tight">
                                    <span className="bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent">
                                        Bonjour {userName}
                                    </span>
                                </div>
                                <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-white max-w-2xl mx-auto leading-[1.1]">
                                    Comment puis-je vous aider aujourd'hui ?
                                </h1>
                            </div>

                            {/* Suggestions Bar */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
                                {SUGGESTIONS.map((s) => (
                                    <button
                                        key={s.label}
                                        onClick={() => handleSuggestionClick(s.label)}
                                        className="group flex items-center gap-4 px-6 py-5 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 shadow-xl"
                                    >
                                        <div className={`p-3 rounded-2xl bg-white/5 group-hover:bg-white/10 transition-colors`}>
                                            <s.icon className={`h-6 w-6 ${s.color}`} />
                                        </div>
                                        <span className="text-lg font-bold text-white/70 group-hover:text-white transition-colors tracking-tight">{s.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-4xl w-full space-y-14 pb-10">
                            {messages.map((message) => (
                                <div
                                    key={message.id}
                                    className={`flex flex-col gap-4 w-full animate-in fade-in slide-in-from-bottom-8 duration-700 ${message.role === "user" ? "items-end" : "items-start"}`}
                                >
                                    {message.role === "assistant" && (
                                        <div className="flex gap-6 w-full group">
                                            <div className="flex-shrink-0 mt-1">
                                                <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]">
                                                    <Sparkles className="h-6 w-6 text-blue-400" />
                                                </div>
                                            </div>
                                            <div className="flex-1 space-y-6">
                                                {/* Copy button — top-right of every completed assistant message */}
                                                {message.content && !message.isProcessing && (
                                                    <div className="flex justify-end -mt-1 mb-1">
                                                        <button
                                                            onClick={() => handleCopy(message.id, message.content)}
                                                            title="Copier le message"
                                                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all duration-200 active:scale-95
                                                                ${copiedId === message.id
                                                                    ? "bg-green-500/10 border-green-500/30 text-green-400"
                                                                    : "bg-white/5 border-white/10 text-white/30 hover:bg-white/10 hover:text-white/70 hover:border-white/20"
                                                                }`}
                                                        >
                                                            {copiedId === message.id
                                                                ? <><Check className="h-3.5 w-3.5" /><span>Copié</span></>
                                                                : <><Copy className="h-3.5 w-3.5" /><span>Copier</span></>
                                                            }
                                                        </button>
                                                    </div>
                                                )}
                                                <div className="text-[18px] md:text-[20px] leading-[1.75] text-white/90 font-medium selection:bg-blue-500/40 font-sans tracking-tight">
                                                    {message.content ? (
                                                        <ReactMarkdown
                                                            remarkPlugins={[remarkGfm]}
                                                            components={{
                                                                // ── Tables ─────────────────────────────────────────
                                                                table: ({ children }) => (
                                                                    <div className="overflow-x-auto my-5 rounded-2xl border border-white/10 shadow-xl">
                                                                        <table className="w-full border-collapse text-[15px]">
                                                                            {children}
                                                                        </table>
                                                                    </div>
                                                                ),
                                                                thead: ({ children }) => (
                                                                    <thead className="bg-white/8 border-b border-white/10">
                                                                        {children}
                                                                    </thead>
                                                                ),
                                                                tbody: ({ children }) => (
                                                                    <tbody className="divide-y divide-white/5">
                                                                        {children}
                                                                    </tbody>
                                                                ),
                                                                tr: ({ children }) => (
                                                                    <tr className="hover:bg-white/5 transition-colors duration-150">
                                                                        {children}
                                                                    </tr>
                                                                ),
                                                                th: ({ children }) => (
                                                                    <th className="px-5 py-3 text-left text-[12px] font-extrabold text-blue-300/90 uppercase tracking-[0.12em] whitespace-nowrap">
                                                                        {children}
                                                                    </th>
                                                                ),
                                                                td: ({ children }) => (
                                                                    <td className="px-5 py-3 text-white/70 text-[14px] leading-relaxed">
                                                                        {children}
                                                                    </td>
                                                                ),
                                                                // ── Code ───────────────────────────────────────────
                                                                code: ({ node, className, children, ...props }: any) => {
                                                                    const isBlock = className?.includes("language-");
                                                                    return isBlock ? (
                                                                        <pre className="bg-black/40 border border-white/10 rounded-2xl px-5 py-4 overflow-x-auto my-4 text-[14px] font-mono text-blue-200 leading-relaxed">
                                                                            <code>{children}</code>
                                                                        </pre>
                                                                    ) : (
                                                                        <code className="bg-white/10 px-2 py-0.5 rounded-lg text-blue-300 text-[0.9em] font-mono" {...props}>
                                                                            {children}
                                                                        </code>
                                                                    );
                                                                },
                                                                // ── Headings ───────────────────────────────────────
                                                                h1: ({ children }) => <h1 className="text-2xl font-extrabold text-white mt-7 mb-3 border-b border-white/10 pb-2">{children}</h1>,
                                                                h2: ({ children }) => <h2 className="text-xl font-bold text-white/90 mt-6 mb-2">{children}</h2>,
                                                                h3: ({ children }) => <h3 className="text-lg font-bold text-white/80 mt-4 mb-1.5">{children}</h3>,
                                                                // ── Lists ──────────────────────────────────────────
                                                                ul: ({ children }) => <ul className="list-disc pl-6 space-y-1.5 my-3 text-white/80">{children}</ul>,
                                                                ol: ({ children }) => <ol className="list-decimal pl-6 space-y-1.5 my-3 text-white/80">{children}</ol>,
                                                                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                                                                // ── Paragraphs ─────────────────────────────────────
                                                                p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                                                                // ── Inline ─────────────────────────────────────────
                                                                strong: ({ children }) => <strong className="font-extrabold text-white">{children}</strong>,
                                                                em: ({ children }) => <em className="italic text-white/75">{children}</em>,
                                                                // ── Block quote ────────────────────────────────────
                                                                blockquote: ({ children }) => (
                                                                    <blockquote className="border-l-4 border-blue-500/50 pl-4 my-3 text-white/55 italic">
                                                                        {children}
                                                                    </blockquote>
                                                                ),
                                                                hr: () => <hr className="border-white/10 my-5" />,
                                                            }}
                                                        >
                                                            {message.content}
                                                        </ReactMarkdown>
                                                    ) : null}

                                                    {/* Blinking cursor — only while streaming */}
                                                    {isLoading && !message.isProcessing && message.id === Math.max(...messages.filter(m => m.role === "assistant").map(m => m.id)) && message.content && (
                                                        <span className="inline-block w-2 h-5 ml-1 align-middle bg-blue-500 animate-pulse rounded-full shadow-[0_0_10px_rgba(59,130,246,0.8)]" />
                                                    )}
                                                    {/* "Thinking…" placeholder — waiting for first token */}
                                                    {!message.content && !message.isProcessing && isLoading && message.id === Math.max(...messages.filter(m => m.role === "assistant").map(m => m.id)) && (
                                                        <span className="text-white/40 italic text-lg block mt-2 animate-pulse">
                                                            {isUploading ? "⏳ Enregistrement du document…" : "Réflexion en cours..."}
                                                        </span>
                                                    )}
                                                    {/* Upload processing placeholder */}
                                                    {!message.content && message.isProcessing && (
                                                        <span className="text-white/40 italic text-lg block mt-2 animate-pulse">📄 Analyse du document en cours...</span>
                                                    )}
                                                </div>

                                                {/* Sources Section */}
                                                {message.sources && message.sources.length > 0 && message.content.length > 0 && (
                                                    <div className="flex flex-wrap gap-3 pt-2 animate-in fade-in slide-in-from-top-4 duration-700">
                                                        {message.sources.map((src: any, idx: number) => {
                                                            const sourceText = typeof src === 'string'
                                                                ? src
                                                                : `[${idx + 1}] ${src.source}${src.pages?.length > 0 ? ` (p.${src.pages.join(', ')})` : ''}`;
                                                            const isClickable = typeof src !== 'string' && src?.source && src?.folder;
                                                            return (
                                                                <button
                                                                    key={idx}
                                                                    type="button"
                                                                    onClick={() => handleSourceClick(src)}
                                                                    disabled={!isClickable}
                                                                    title={isClickable ? `Ouvrir ${src.source}` : undefined}
                                                                    className={`group/src flex items-center gap-2.5 px-4 py-2 bg-white/5 border border-white/10 rounded-2xl text-xs font-bold text-white/50 transition-all shadow-sm
                                                                        ${isClickable
                                                                            ? "hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/30 cursor-pointer active:scale-95"
                                                                            : "cursor-default"
                                                                        }`}
                                                                >
                                                                    <FileText className="h-3.5 w-3.5 text-blue-400/70 group-hover/src:text-blue-400 flex-shrink-0" />
                                                                    {sourceText}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* AI Actions */}
                                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0">
                                                    <button className="p-2.5 text-white/30 hover:text-white hover:bg-white/10 rounded-xl transition-all border border-transparent hover:border-white/10">
                                                        <ThumbsUp className="h-4.5 w-4.5" />
                                                    </button>
                                                    <button className="p-2.5 text-white/30 hover:text-white hover:bg-white/10 rounded-xl transition-all border border-transparent hover:border-white/10">
                                                        <ThumbsDown className="h-4.5 w-4.5" />
                                                    </button>
                                                    <button className="p-2.5 text-white/30 hover:text-white hover:bg-white/10 rounded-xl transition-all border border-transparent hover:border-white/10">
                                                        <Copy className="h-4.5 w-4.5" />
                                                    </button>
                                                    <button className="p-2.5 text-white/30 hover:text-white hover:bg-white/10 rounded-xl transition-all border border-transparent hover:border-white/10">
                                                        <MoreHorizontal className="h-4.5 w-4.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {message.role === "user" && (
                                        message.isFileUpload ? (
                                            /* Legacy standalone PDF attachment chip (doUpload path) */
                                            <div className="flex items-center gap-3 px-6 py-4 rounded-[2rem] rounded-tr-sm bg-white/5 border border-blue-500/30 text-white/80 shadow-lg max-w-[85%] md:max-w-[70%]">
                                                <div className="p-2 rounded-xl bg-blue-500/20 border border-blue-500/30">
                                                    <FileText className="h-5 w-5 text-blue-400" />
                                                </div>
                                                <span className="text-[16px] font-bold truncate">{message.content.replace("📄 ", "")}</span>
                                            </div>
                                        ) : (
                                            /* Text bubble — with optional inline-attachment chip above */
                                            <div className="flex flex-col items-end gap-2 max-w-[85%] md:max-w-[70%]">
                                                {message.attachmentName && (
                                                    <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-blue-500/30 rounded-2xl self-end">
                                                        <FileText className="h-4 w-4 text-blue-400 flex-shrink-0" />
                                                        <span className="text-sm font-semibold text-white/60 truncate max-w-[220px]">
                                                            {message.attachmentName}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white px-8 py-5 rounded-[2.5rem] rounded-tr-sm text-[18px] md:text-[20px] shadow-2xl shadow-blue-900/20 leading-relaxed font-bold tracking-tight border border-white/10 w-full">
                                                    {message.content}
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            ))}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                {/* Fixed Bottom Central Input Area */}
                <div className="absolute bottom-0 left-0 right-0 z-50">
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505] to-transparent h-[150%] -top-[50%] pointer-events-none" />
                    <div className="relative p-6 md:p-10">
                        <div className="max-w-4xl mx-auto relative">
                            <div className="relative group">
                                <div className="absolute -inset-1 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-blue-600/10 rounded-[2.5rem] blur-xl opacity-50 group-focus-within:opacity-100 transition duration-700" />
                                <div className="relative flex flex-col rounded-[2.5rem] bg-[#1a1a1a]/90 backdrop-blur-3xl border border-white/10 p-5 shadow-2xl focus-within:border-blue-500/30 transition-all duration-300">
                                    {/* Pending attachment chip — shown inside the box before the textarea */}
                                    {pendingAttachment && (
                                        <div className="flex items-center gap-2 px-3 pb-3">
                                            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-sm max-w-xs">
                                                <FileText className="h-4 w-4 text-blue-400 flex-shrink-0" />
                                                <span className="text-white/70 font-medium truncate">
                                                    {pendingAttachment.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => { setPendingAttachment(null); setPendingBucket(null); }}
                                                    className="text-white/30 hover:text-white transition-colors ml-0.5 flex-shrink-0"
                                                    title="Retirer le fichier"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    <textarea
                                        ref={textareaRef}
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        placeholder="Posez votre question ici..."
                                        className="w-full bg-transparent px-4 py-2 text-xl md:text-2xl text-white border-none focus:ring-0 placeholder:text-white/20 resize-none min-h-[44px] overflow-y-auto leading-relaxed no-scrollbar focus:outline-none font-bold"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                handleSubmit();
                                            }
                                        }}
                                    />
                                    {/* Hidden file input — triggered by the paperclip button */}
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".pdf,.xlsx,.xls,.csv"
                                        className="hidden"
                                        onChange={handleFileChange}
                                    />

                                    <div className="flex items-center justify-between mt-4 px-2">
                                        <div className="flex items-center gap-2">
                                            {/* New discussion */}
                                            <button
                                                type="button"
                                                onClick={handleNewChat}
                                                className="p-2.5 text-white/50 hover:text-blue-400 hover:bg-white/5 rounded-xl transition-all"
                                                title="Nouvelle discussion"
                                            >
                                                <Plus className="h-6 w-6" />
                                            </button>
                                            {/* PDF upload */}
                                            <button
                                                type="button"
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={isUploading || isLoading}
                                                className="p-2.5 text-white/50 hover:text-blue-400 hover:bg-white/5 rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                                title="Joindre un document (PDF, Excel, CSV)"
                                            >
                                                {isUploading
                                                    ? <RefreshCw className="h-6 w-6 animate-spin text-blue-400" />
                                                    : <Paperclip className="h-6 w-6" />
                                                }
                                            </button>
                                            <button type="button" className="p-2.5 text-white/50 hover:text-white hover:bg-white/5 rounded-xl transition-all">
                                                <Mic className="h-6 w-6" />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            {isLoading ? (
                                                /* Stop button — aborts the current generation */
                                                <button
                                                    onClick={handleStop}
                                                    className="flex items-center gap-3 px-8 py-2.5 rounded-2xl font-bold bg-red-600/80 text-white hover:bg-red-500 transition-all transform active:scale-95 shadow-xl shadow-red-900/20 border border-red-500/30"
                                                >
                                                    <span className="hidden md:inline">Arrêter</span>
                                                    <Square className="h-5 w-5 fill-current" />
                                                </button>
                                            ) : (
                                                /* Send button */
                                                <button
                                                    onClick={() => handleSubmit()}
                                                    disabled={!input.trim()}
                                                    className={`flex items-center gap-3 px-8 py-2.5 rounded-2xl font-bold transition-all transform active:scale-95 shadow-xl ${input.trim() ? "bg-blue-600 text-white hover:bg-blue-500 shadow-blue-600/20" : "bg-white/10 text-white/30 border border-white/5"}`}
                                                >
                                                    <span className="hidden md:inline">Envoyer</span>
                                                    <Send className="h-5 w-5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-6 text-center opacity-30">
                                <p className="text-[9px] text-white font-bold uppercase tracking-[0.3em]">
                                    Wimbee Assistant • IA générative de confiance
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
