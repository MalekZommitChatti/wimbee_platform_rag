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
import { useAuth } from "@/contexts/AuthContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getChatHistory, getChatSessions, createChatSession, deleteChatSession, saveChatMessage } from "@/actions/chat";
import { ConfirmationDialog } from "@/components/ui/Feedback";

type BucketInfo = {
    bucket_name: string;
    display_name: string;
    collection: string;
};

const SUGGESTIONS = [
    { label: "Créer une image", icon: ImageIcon, color: "text-blue-500 bg-blue-500/10" },
    { label: "Créer de la musique", icon: Music, color: "text-purple-500 bg-purple-500/10" },
    { label: "Rédiger", icon: PenTool, color: "text-amber-500 bg-amber-500/10" },
    { label: "Aide-moi à apprendre", icon: GraduationCap, color: "text-emerald-500 bg-emerald-500/10" },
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
    const { currentUser } = useAuth();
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
    const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    const userName = currentUser?.name?.split(" ")[0] || "";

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

        if (currentUser?.id) {
            initChat();
        }
    }, [currentUser?.id]);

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
        setSessionToDelete(sessionId);
    };

    const confirmDeleteSession = async () => {
        if (!sessionToDelete) return;
        const sessionId = sessionToDelete;
        setSessionToDelete(null);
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
                    user_id:   currentUser?.email,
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
        <div className="flex h-full w-full bg-background text-foreground overflow-hidden font-sans">
            {/* Sidebar */}
            <div 
                className={`flex flex-col bg-card border-r border-border transition-all duration-300 ease-in-out z-30 ${isSidebarOpen ? 'w-72 sm:w-80' : 'w-0 opacity-0 pointer-events-none'}`}
            >
                <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                            <Bot className="h-5 w-5" />
                        </div>
                        <span className="font-bold text-lg tracking-tight text-foreground">
                            Wimbee <span className="text-primary">AI</span>
                        </span>
                    </div>
                    <button 
                        onClick={() => setIsSidebarOpen(false)} 
                        className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground transition-all"
                        title="Fermer la barre latérale"
                    >
                        <PanelLeftClose className="h-5 w-5" />
                    </button>
                </div>
                
                <div className="p-4">
                    <button 
                        onClick={handleNewChat}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-medium text-sm transition-all shadow-xs active:scale-98"
                    >
                        <Plus className="h-4 w-4" />
                        <span>Nouvelle discussion</span>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3 space-y-1.5 no-scrollbar pb-6">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Historique
                    </div>
                    {sessions.map((s, index) => (
                        <div 
                            key={s.id || index}
                            onClick={() => handleSwitchSession(s.id)}
                            className={`group relative flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all ${
                                currentSessionId === s.id 
                                    ? 'bg-secondary text-foreground font-semibold shadow-xs' 
                                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                            }`}
                        >
                            {currentSessionId === s.id && (
                                <div className="absolute left-0 w-1 h-5 bg-primary rounded-r-full" />
                            )}
                            <div className="flex items-center gap-2.5 overflow-hidden ml-1">
                                <Clock className={`h-4 w-4 shrink-0 ${currentSessionId === s.id ? 'text-primary' : 'opacity-50'}`} />
                                <span className="text-sm truncate">{s.title || "Discussion sans titre"}</span>
                            </div>
                            <button 
                                onClick={(e) => handleDeleteSession(e, s.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/10 hover:text-destructive rounded-lg transition-all"
                                title="Supprimer la discussion"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    ))}
                    {sessions.length === 0 && !isHistoryLoading && (
                        <p className="text-xs text-muted-foreground/60 px-3 py-4 text-center">
                            Aucune discussion précédente.
                        </p>
                    )}
                </div>

                <div className="p-4 border-t border-border bg-secondary/30">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-card border border-border">
                        <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">
                            {userName[0] || "U"}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">{userName || "Utilisateur"}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{currentUser?.email}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Bucket Selection Modal ──────────────────────────────────────────── */}
            {showBucketModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/50 backdrop-blur-xs"
                        onClick={handleBucketCancel}
                    />

                    {/* Panel */}
                    <div className="relative z-10 w-full max-w-sm bg-card border border-border rounded-2xl shadow-xl p-6 animate-in fade-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="flex items-center gap-3 mb-5">
                            <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                                <Folder className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-semibold text-foreground leading-tight">
                                    Choisir un espace de stockage
                                </h2>
                                {pendingAttachment && (
                                    <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[220px]">
                                        {pendingAttachment.name}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Bucket list */}
                        <div className="space-y-2">
                            {availableBuckets.map((bucket) => (
                                <button
                                    key={bucket.bucket_name}
                                    onClick={() => handleBucketConfirm(bucket.bucket_name)}
                                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-secondary/40 border border-border hover:bg-secondary hover:border-primary/40 transition-all group text-left"
                                >
                                    <div className="p-1.5 rounded-lg bg-card border border-border group-hover:border-primary/30 transition-all shrink-0">
                                        <Folder className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                    </div>
                                    <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                        {bucket.display_name}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* Cancel */}
                        <button
                            onClick={handleBucketCancel}
                            className="w-full mt-4 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                        >
                            Annuler
                        </button>
                    </div>
                </div>
            )}

            <ConfirmationDialog
                open={sessionToDelete !== null}
                title="Supprimer cette discussion ?"
                message="Cette discussion et son historique seront définitivement supprimés."
                confirmLabel="Supprimer"
                cancelLabel="Annuler"
                onCancel={() => setSessionToDelete(null)}
                onConfirm={confirmDeleteSession}
            />

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col relative h-full overflow-hidden z-20">
                {/* Header Title Placement */}
                <div className="h-16 flex items-center justify-between px-6 z-40 bg-card/80 backdrop-blur-md border-b border-border">
                    <div className="flex items-center gap-3">
                        {!isSidebarOpen && (
                            <button 
                                onClick={() => setIsSidebarOpen(true)} 
                                className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-all border border-border"
                                title="Ouvrir la barre latérale"
                            >
                                <PanelLeftOpen className="h-5 w-5" />
                            </button>
                        )}
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                                <Sparkles className="h-4 w-4" />
                            </div>
                            <span className="font-semibold text-base text-foreground">Assistant Wimbee</span>
                        </div>
                    </div>
                    
                    {!isLandingState && (
                        <div className="hidden sm:flex items-center gap-2 bg-secondary/80 px-3.5 py-1.5 rounded-full border border-border text-xs font-medium text-muted-foreground">
                            <div className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span className="truncate max-w-[200px]">
                                {sessions.find(s => s.id === currentSessionId)?.title || "Discussion active"}
                            </span>
                        </div>
                    )}

                    <div className="flex items-center gap-2">
                        <button 
                            onClick={handleNewChat}
                            className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-all border border-transparent hover:border-border"
                            title="Nouvelle discussion"
                        >
                            <MessageSquarePlus className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                <div className={`flex-1 overflow-y-auto px-4 md:px-8 pt-6 pb-44 space-y-8 no-scrollbar scroll-smooth flex flex-col items-center ${isLandingState ? 'justify-center min-h-full' : ''}`}>
                    {isLandingState ? (
                        <div className="w-full max-w-3xl px-4 py-8 animate-in fade-in slide-in-from-bottom-6 duration-500">
                            <div className="text-center space-y-3 mb-10">
                                <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-primary/10 border border-primary/20 text-primary mb-2">
                                    <Sparkles className="h-8 w-8" />
                                </div>
                                <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground">
                                    Bonjour {userName}
                                </h1>
                                <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">
                                    Comment puis-je vous aider aujourd'hui ? Posez une question ou sélectionnez une suggestion.
                                </p>
                            </div>

                            {/* Suggestions Bar */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-2xl mx-auto">
                                {SUGGESTIONS.map((s) => (
                                    <button
                                        key={s.label}
                                        onClick={() => handleSuggestionClick(s.label)}
                                        className="group flex items-center gap-3.5 p-4 rounded-2xl bg-card border border-border hover:border-primary/40 hover:bg-secondary/40 transition-all duration-200 shadow-xs hover:shadow-sm text-left"
                                    >
                                        <div className={`p-2.5 rounded-xl ${s.color}`}>
                                            <s.icon className="h-5 w-5" />
                                        </div>
                                        <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                            {s.label}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-3xl w-full space-y-8 pb-6">
                            {messages.map((message) => (
                                <div
                                    key={message.id}
                                    className={`flex flex-col gap-2 w-full animate-in fade-in slide-in-from-bottom-4 duration-300 ${message.role === "user" ? "items-end" : "items-start"}`}
                                >
                                    {message.role === "assistant" && (
                                        <div className="flex gap-4 w-full group">
                                            <div className="shrink-0 mt-1">
                                                <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
                                                    <Sparkles className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="flex-1 space-y-3 min-w-0">
                                                {/* Copy button */}
                                                {message.content && !message.isProcessing && (
                                                    <div className="flex justify-end -mt-1 mb-1">
                                                        <button
                                                            onClick={() => handleCopy(message.id, message.content)}
                                                            title="Copier le message"
                                                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-all duration-200 active:scale-95
                                                                ${copiedId === message.id
                                                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                                                                    : "bg-secondary/60 border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
                                                                }`}
                                                        >
                                                            {copiedId === message.id
                                                                ? <><Check className="h-3.5 w-3.5" /><span>Copié</span></>
                                                                : <><Copy className="h-3.5 w-3.5" /><span>Copier</span></>
                                                            }
                                                        </button>
                                                    </div>
                                                )}
                                                
                                                <div className="text-sm sm:text-base leading-relaxed text-foreground font-normal">
                                                    {message.content ? (
                                                        <ReactMarkdown
                                                            remarkPlugins={[remarkGfm]}
                                                            components={{
                                                                // ── Tables ─────────────────────────────────────────
                                                                table: ({ children }) => (
                                                                    <div className="overflow-x-auto my-4 rounded-xl border border-border bg-card shadow-xs">
                                                                        <table className="w-full border-collapse text-sm">
                                                                            {children}
                                                                        </table>
                                                                    </div>
                                                                ),
                                                                thead: ({ children }) => (
                                                                    <thead className="bg-secondary/70 border-b border-border">
                                                                        {children}
                                                                    </thead>
                                                                ),
                                                                tbody: ({ children }) => (
                                                                    <tbody className="divide-y divide-border">
                                                                        {children}
                                                                    </tbody>
                                                                ),
                                                                tr: ({ children }) => (
                                                                    <tr className="hover:bg-secondary/30 transition-colors duration-150">
                                                                        {children}
                                                                    </tr>
                                                                ),
                                                                th: ({ children }) => (
                                                                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-foreground uppercase tracking-wider whitespace-nowrap">
                                                                        {children}
                                                                    </th>
                                                                ),
                                                                td: ({ children }) => (
                                                                    <td className="px-4 py-2.5 text-foreground/90 text-sm leading-relaxed">
                                                                        {children}
                                                                    </td>
                                                                ),
                                                                // ── Code ───────────────────────────────────────────
                                                                code: ({ node, className, children, ...props }: any) => {
                                                                    const isBlock = className?.includes("language-");
                                                                    return isBlock ? (
                                                                        <pre className="bg-secondary/80 border border-border rounded-xl px-4 py-3 overflow-x-auto my-3 text-sm font-mono text-foreground leading-relaxed">
                                                                            <code>{children}</code>
                                                                        </pre>
                                                                    ) : (
                                                                        <code className="bg-secondary px-1.5 py-0.5 rounded-md text-primary font-mono text-xs border border-border" {...props}>
                                                                            {children}
                                                                        </code>
                                                                    );
                                                                },
                                                                // ── Headings ───────────────────────────────────────
                                                                h1: ({ children }) => <h1 className="text-xl font-bold text-foreground mt-5 mb-2 border-b border-border pb-1.5">{children}</h1>,
                                                                h2: ({ children }) => <h2 className="text-lg font-semibold text-foreground mt-4 mb-2">{children}</h2>,
                                                                h3: ({ children }) => <h3 className="text-base font-semibold text-foreground mt-3 mb-1">{children}</h3>,
                                                                // ── Lists ──────────────────────────────────────────
                                                                ul: ({ children }) => <ul className="list-disc pl-5 space-y-1 my-2 text-foreground/90">{children}</ul>,
                                                                ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1 my-2 text-foreground/90">{children}</ol>,
                                                                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                                                                // ── Paragraphs ─────────────────────────────────────
                                                                p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
                                                                // ── Inline ─────────────────────────────────────────
                                                                strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                                                                em: ({ children }) => <em className="italic text-foreground/85">{children}</em>,
                                                                // ── Block quote ────────────────────────────────────
                                                                blockquote: ({ children }) => (
                                                                    <blockquote className="border-l-2 border-primary/50 pl-3.5 my-2 text-muted-foreground italic">
                                                                        {children}
                                                                    </blockquote>
                                                                ),
                                                                hr: () => <hr className="border-border my-4" />,
                                                            }}
                                                        >
                                                            {message.content}
                                                        </ReactMarkdown>
                                                    ) : null}

                                                    {/* Blinking cursor */}
                                                    {isLoading && !message.isProcessing && message.id === Math.max(...messages.filter(m => m.role === "assistant").map(m => m.id)) && message.content && (
                                                        <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse rounded-full" />
                                                    )}
                                                    {/* "Thinking…" placeholder */}
                                                    {!message.content && !message.isProcessing && isLoading && message.id === Math.max(...messages.filter(m => m.role === "assistant").map(m => m.id)) && (
                                                        <span className="text-muted-foreground italic text-sm block mt-1 animate-pulse">
                                                            {isUploading ? "⏳ Enregistrement du document…" : "Réflexion en cours..."}
                                                        </span>
                                                    )}
                                                    {/* Upload processing placeholder */}
                                                    {!message.content && message.isProcessing && (
                                                        <span className="text-muted-foreground italic text-sm block mt-1 animate-pulse">📄 Analyse du document en cours...</span>
                                                    )}
                                                </div>

                                                {/* Sources Section */}
                                                {message.sources && message.sources.length > 0 && message.content.length > 0 && (
                                                    <div className="flex flex-wrap gap-2 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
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
                                                                    className={`group/src flex items-center gap-2 px-3 py-1.5 bg-secondary/60 border border-border rounded-xl text-xs font-medium text-foreground/80 transition-all shadow-2xs
                                                                        ${isClickable
                                                                            ? "hover:bg-secondary hover:text-primary hover:border-primary/40 cursor-pointer active:scale-95"
                                                                            : "cursor-default"
                                                                        }`}
                                                                >
                                                                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                    <span className="truncate max-w-[220px]">{sourceText}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* AI Actions */}
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-muted-foreground">
                                                    <button className="p-1.5 hover:text-foreground hover:bg-secondary rounded-lg transition-all" title="Utile">
                                                        <ThumbsUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button className="p-1.5 hover:text-foreground hover:bg-secondary rounded-lg transition-all" title="Pas utile">
                                                        <ThumbsDown className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {message.role === "user" && (
                                        message.isFileUpload ? (
                                            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl rounded-tr-xs bg-secondary border border-border text-foreground text-sm shadow-xs max-w-[85%] sm:max-w-[75%]">
                                                <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                                                    <FileText className="h-4 w-4" />
                                                </div>
                                                <span className="font-medium truncate">{message.content.replace("📄 ", "")}</span>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-end gap-1.5 max-w-[85%] sm:max-w-[75%]">
                                                {message.attachmentName && (
                                                    <div className="flex items-center gap-2 px-3 py-1 bg-secondary border border-border rounded-xl self-end text-xs text-muted-foreground">
                                                        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                                                        <span className="font-medium truncate max-w-[200px]">
                                                            {message.attachmentName}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="bg-primary text-primary-foreground px-5 py-3 rounded-2xl rounded-tr-xs text-sm sm:text-base font-normal shadow-xs leading-relaxed">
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
                <div className="absolute bottom-0 left-0 right-0 z-50 pointer-events-none p-4 sm:p-6 bg-gradient-to-t from-background via-background/95 to-transparent">
                    <div className="max-w-3xl mx-auto pointer-events-auto">
                        <div className="relative rounded-2xl bg-card border border-border shadow-md focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10 transition-all p-3 sm:p-4">
                            {/* Pending attachment chip */}
                            {pendingAttachment && (
                                <div className="flex items-center gap-2 pb-2">
                                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-secondary border border-border rounded-xl text-xs max-w-xs text-foreground">
                                        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                                        <span className="font-medium truncate">
                                            {pendingAttachment.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => { setPendingAttachment(null); setPendingBucket(null); }}
                                            className="text-muted-foreground hover:text-foreground transition-colors ml-0.5 shrink-0"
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
                                placeholder="Posez votre question ici... (Entrée pour envoyer)"
                                className="w-full bg-transparent px-1 py-1 text-sm sm:text-base text-foreground border-none placeholder:text-muted-foreground resize-none min-h-[44px] max-h-36 overflow-y-auto leading-relaxed no-scrollbar focus:outline-none"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSubmit();
                                    }
                                }}
                            />

                            {/* Hidden file input */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf,.xlsx,.xls,.csv"
                                className="hidden"
                                onChange={handleFileChange}
                            />

                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={handleNewChat}
                                        className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-all"
                                        title="Nouvelle discussion"
                                    >
                                        <Plus className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading || isLoading}
                                        className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                        title="Joindre un document (PDF, Excel, CSV)"
                                    >
                                        {isUploading
                                            ? <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                                            : <Paperclip className="h-4 w-4" />
                                        }
                                    </button>
                                </div>

                                <div className="flex items-center gap-2">
                                    {isLoading ? (
                                        <button
                                            onClick={handleStop}
                                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-medium text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all shadow-xs"
                                        >
                                            <span>Arrêter</span>
                                            <Square className="h-3.5 w-3.5 fill-current" />
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleSubmit()}
                                            disabled={!input.trim()}
                                            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-medium text-xs bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs"
                                        >
                                            <span>Envoyer</span>
                                            <Send className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
