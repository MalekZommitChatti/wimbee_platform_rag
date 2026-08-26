"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { chatService, ConversationItem, DirectMessageItem } from "@/services/ChatService";
import { notificationService } from "@/services/NotificationService";
import { supabaseClient } from "@/lib/supabaseClient";
import { ChatSidebar } from "./ChatSidebar";
import { ChatWindow } from "./ChatWindow";
import { MessageSquare, Loader2 } from "lucide-react";
import { FeedbackMessage } from "@/components/ui/Feedback";

export function ChatLayout() {
    const { currentUser } = useAuth();
    const searchParams = useSearchParams();
    const queryUserId = searchParams.get("user");
    const queryConvId = searchParams.get("conversation");

    const [conversations, setConversations] = useState<ConversationItem[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [messages, setMessages] = useState<DirectMessageItem[]>([]);
    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    // Online presence
    const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());

    // Typing indicators: Map partnerId -> isTyping
    const [typingUserIds, setTypingUserIds] = useState<Set<string>>(new Set());

    const activeConversation = conversations.find(c => c.id === selectedId);

    // Load conversations
    const loadConversations = useCallback(async () => {
        if (!currentUser?.id) return;
        try {
            const list = await chatService.getConversations();
            setConversations(list);
        } catch (err) {
            console.error("Failed to load conversations:", err);
        } finally {
            setLoadingConversations(false);
        }
    }, [currentUser?.id]);

    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    // Handle deep links (?user=xyz or ?conversation=abc)
    useEffect(() => {
        if (!currentUser?.id) return;

        async function handleDeepLink() {
            if (queryUserId && queryUserId !== currentUser?.id) {
                try {
                    const sessionId = await chatService.getOrCreateConversation(queryUserId);
                    await loadConversations();
                    setSelectedId(sessionId);
                } catch (e) {
                    console.error("Failed to init conversation for user param:", e);
                }
            } else if (queryConvId) {
                setSelectedId(queryConvId);
            }
        }

        handleDeepLink();
    }, [queryUserId, queryConvId, currentUser?.id, loadConversations]);

    // Track online presence via Supabase Realtime Presence
    useEffect(() => {
        if (!currentUser?.id) return;

        const presenceChannel = supabaseClient.channel('online-presence', {
            config: {
                presence: {
                    key: currentUser.id
                }
            }
        });

        presenceChannel
            .on('presence', { event: 'sync' }, () => {
                const state = presenceChannel.presenceState();
                const userIds = new Set<string>();
                Object.keys(state).forEach(key => {
                    userIds.add(key);
                });
                setOnlineUserIds(userIds);
            })
            .on('presence', { event: 'join' }, ({ key }: { key: string }) => {
                setOnlineUserIds(prev => new Set([...prev, key]));
            })
            .on('presence', { event: 'leave' }, ({ key }: { key: string }) => {
                setOnlineUserIds(prev => {
                    const next = new Set(prev);
                    next.delete(key);
                    return next;
                });
            })
            .subscribe(async (status: string) => {
                if (status === 'SUBSCRIBED') {
                    await presenceChannel.track({
                        userId: currentUser.id,
                        name: currentUser.name,
                        onlineAt: new Date().toISOString()
                    });
                }
            });

        return () => {
            presenceChannel.untrack();
            supabaseClient.removeChannel(presenceChannel);
        };
    }, [currentUser?.id, currentUser?.name]);

    // Listen on user-level channel for new incoming direct messages from any user
    useEffect(() => {
        if (!currentUser?.id) return;

        const userChannel = supabaseClient.channel(`user-chat-${currentUser.id}`);

        userChannel
            .on('broadcast', { event: 'incoming-direct-message' }, ({ payload }: { payload: any }) => {
                const incoming = payload as DirectMessageItem & { senderName?: string };

                // Update conversation in list
                setConversations(prev => {
                    const existingIndex = prev.findIndex(c => c.id === incoming.conversationId);
                    if (existingIndex >= 0) {
                        const updated = [...prev];
                        const conv = updated[existingIndex];
                        const isCurrentActive = selectedId === incoming.conversationId;

                        updated[existingIndex] = {
                            ...conv,
                            lastMessage: incoming.content,
                            lastMessageTime: incoming.createdAt,
                            unreadCount: isCurrentActive ? 0 : conv.unreadCount + 1
                        };
                        // Sort to top
                        return updated.sort((a, b) => new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime());
                    } else {
                        // Reload conversations to pull full new partner details
                        loadConversations();
                        return prev;
                    }
                });

                // If this is the active conversation, append message and mark as read immediately
                if (selectedId === incoming.conversationId) {
                    setMessages(prev => {
                        if (prev.some(m => m.id === incoming.id)) return prev;
                        return [...prev, incoming];
                    });
                    chatService.markAsRead(incoming.conversationId, incoming.senderId);
                }
            })
            .subscribe();

        return () => {
            supabaseClient.removeChannel(userChannel);
        };
    }, [currentUser?.id, selectedId, loadConversations]);

    // Load messages when selectedId changes
    useEffect(() => {
        if (!selectedId) {
            setMessages([]);
            return;
        }

        let isCancelled = false;
        setLoadingMessages(true);

        chatService.getMessages(selectedId).then(msgs => {
            if (!isCancelled) {
                setMessages(msgs);
                setLoadingMessages(false);
            }
        }).catch(err => {
            console.error("Failed to load messages for conversation:", err);
            if (!isCancelled) setLoadingMessages(false);
        });

        // Mark unread messages in this conversation as read
        if (activeConversation?.partnerId) {
            chatService.markAsRead(selectedId, activeConversation.partnerId);
            setConversations(prev => prev.map(c => c.id === selectedId ? { ...c, unreadCount: 0 } : c));
        }

        return () => {
            isCancelled = true;
        };
    }, [selectedId, activeConversation?.partnerId]);

    // Listen on active conversation channel for real-time messages, typing indicators, and read receipts
   /* useEffect(() => {
        if (!selectedId || !currentUser?.id) return;

        const convChannel = supabaseClient.channel(`chat-conversation-${selectedId}`);

        convChannel
            .on('broadcast', { event: 'new-message' }, ({ payload }: { payload: any }) => {
                const newMsg = payload as DirectMessageItem;
                setMessages(prev => {
                    if (prev.some(m => m.id === newMsg.id)) return prev;
                    return [...prev, newMsg];
                });

                // If sent by partner, mark as read
                if (newMsg.senderId !== currentUser.id && activeConversation?.partnerId) {
                    chatService.markAsRead(selectedId, activeConversation.partnerId);
                }
            })
            .on('broadcast', { event: 'typing' }, ({ payload }: { payload: any }) => {
                const { userId, isTyping } = payload;
                if (userId !== currentUser.id) {
                    setTypingUserIds(prev => {
                        const next = new Set(prev);
                        if (isTyping) next.add(userId);
                        else next.delete(userId);
                        return next;
                    });
                }
            })
            .on('broadcast', { event: 'messages-read' }, ({ payload }: { payload: any }) => {
                const { readBy } = payload;
                if (readBy !== currentUser.id) {
                    // Update sent messages to read = true
                    setMessages(prev => prev.map(m => m.senderId === currentUser.id ? { ...m, read: true } : m));
                }
            })
            .subscribe();

        return () => {
            supabaseClient.removeChannel(convChannel);
        };
    }, [selectedId, currentUser?.id, activeConversation?.partnerId]);
*/
    // Send typing broadcast event
    useEffect(() => {
        if (!selectedId || !currentUser?.id) return;

        const convChannel = supabaseClient.channel(`chat-conversation-${selectedId}`);

        convChannel
            .on('broadcast', { event: 'new-message' }, ({ payload }: { payload: any }) => {
                const newMsg = payload as DirectMessageItem;

                // Skip messages we sent ourselves — the sender already has this message
                // locally via the optimistic update in handleSendMessage, and it gets
                // swapped for the real record once that send resolves. Without this guard,
                // a broadcast arriving before the promise resolves fails the tempId-based
                // dedupe check below, gets appended, and the promise-resolution swap then
                // leaves two copies.
                if (newMsg.senderId === currentUser.id) return;

                setMessages(prev => {
                    if (prev.some(m => m.id === newMsg.id)) return prev;
                    return [...prev, newMsg];
                });

                // Sent by partner, mark as read
                if (activeConversation?.partnerId) {
                    chatService.markAsRead(selectedId, activeConversation.partnerId);
                }
            })
            .on('broadcast', { event: 'typing' }, ({ payload }: { payload: any }) => {
                const { userId, isTyping } = payload;
                if (userId !== currentUser.id) {
                    setTypingUserIds(prev => {
                        const next = new Set(prev);
                        if (isTyping) next.add(userId);
                        else next.delete(userId);
                        return next;
                    });
                }
            })
            .on('broadcast', { event: 'messages-read' }, ({ payload }: { payload: any }) => {
                const { readBy } = payload;
                if (readBy !== currentUser.id) {
                    // Update sent messages to read = true
                    setMessages(prev => prev.map(m => m.senderId === currentUser.id ? { ...m, read: true } : m));
                }
            })
            .subscribe();

        return () => {
            supabaseClient.removeChannel(convChannel);
        };
    }, [selectedId, currentUser?.id, activeConversation?.partnerId]);
    const handleTyping = (isTyping: boolean) => {
        if (!selectedId || !currentUser?.id) return;
        const convChannel = supabaseClient.channel(`chat-conversation-${selectedId}`);
        convChannel.send({
            type: 'broadcast',
            event: 'typing',
            payload: {
                userId: currentUser.id,
                isTyping
            }
        });
    };

    // Send message handler
    const handleSendMessage = async (content: string) => {
        if (!selectedId || !activeConversation || !currentUser?.id) return;

        const partnerId = activeConversation.partnerId;
        const tempId = `temp-${Date.now()}`;
        const createdAt = new Date().toISOString();

        // Optimistic UI update
        const optimisticMsg: DirectMessageItem = {
            id: tempId,
            conversationId: selectedId,
            senderId: currentUser.id,
            receiverId: partnerId,
            content,
            read: false,
            createdAt
        };

        setMessages(prev => [...prev, optimisticMsg]);

        // Update conversation list item last message
        setConversations(prev => {
            const updated = prev.map(c => {
                if (c.id === selectedId) {
                    return {
                        ...c,
                        lastMessage: content,
                        lastMessageTime: createdAt
                    };
                }
                return c;
            });
            return updated.sort((a, b) => new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime());
        });

        try {
            const realMessage = await chatService.sendMessage(selectedId, partnerId, content);
            // Replace temporary message with real DB message
            setMessages(prev => prev.map(m => m.id === tempId ? realMessage : m));
        } catch (err) {
            console.error("Failed to send message:", err);
            // Remove optimistic message on error
            setMessages(prev => prev.filter(m => m.id !== tempId));
            setFeedback("Failed to send message. Please try again.");
        }
    };

    // Start new chat with partner
    const handleStartNewChat = async (partnerId: string) => {
        try {
            const sessionId = await chatService.getOrCreateConversation(partnerId);
            await loadConversations();
            setSelectedId(sessionId);
        } catch (err) {
            console.error("Failed to start new conversation:", err);
        }
    };

    // Mark chat notifications as read when conversation is opened
    useEffect(() => {
        if (!selectedId || !currentUser?.id) return;

        const markChatNotificationsRead = async () => {
            try {
                const list = await notificationService.getAllNotifications();
                const matches = list.filter((notification) =>
                    notification.type === "chat" &&
                    (notification.conversationId === selectedId || notification.link === `/messages?conversation=${selectedId}`)
                );

                for (const notification of matches) {
                    if (!notification.read) {
                        await notificationService.markAsRead(notification.id);
                    }
                }

                if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("notifications:mark-read-by-conversation", {
                        detail: { conversationId: selectedId }
                    }));
                }
            } catch (err) {
                console.error("Failed to mark chat notifications as read:", err);
            }
        };

        void markChatNotificationsRead();
    }, [selectedId, currentUser?.id]);

    return (
        <div className="flex h-[calc(100vh-10rem)] min-h-[500px] bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
            {feedback && <div className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"><FeedbackMessage message={feedback} onDismiss={() => setFeedback(null)} /></div>}
            {/* Sidebar */}
            <div className={`w-full md:w-80 lg:w-96 flex-shrink-0 ${selectedId ? "hidden md:block" : "block"}`}>
                <ChatSidebar
                    conversations={conversations}
                    selectedId={selectedId}
                    onlineUserIds={onlineUserIds}
                    typingUserIds={typingUserIds}
                    currentUserId={currentUser?.id}
                    onSelect={(id) => setSelectedId(id)}
                    onStartNewChat={handleStartNewChat}
                />
            </div>

            {/* Main Window */}
            <div className={`flex-1 flex flex-col min-w-0 ${!selectedId ? "hidden md:flex" : "flex"}`}>
                {activeConversation ? (
                    loadingMessages ? (
                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
                            <Loader2 className="w-6 h-6 animate-spin text-primary" />
                            <span className="text-xs">Loading conversation...</span>
                        </div>
                    ) : (
                        <ChatWindow
                            partner={{
                                id: activeConversation.partnerId,
                                name: activeConversation.partnerName,
                                avatar: activeConversation.partnerAvatar,
                                role: activeConversation.partnerRole,
                                isOnline: onlineUserIds.has(activeConversation.partnerId),
                                isTyping: typingUserIds.has(activeConversation.partnerId)
                            }}
                            messages={messages}
                            currentUserId={currentUser?.id}
                            onSendMessage={handleSendMessage}
                            onTyping={handleTyping}
                            onBack={() => setSelectedId(null)}
                        />
                    )
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center p-8 text-muted-foreground">
                        <div className="rounded-full bg-secondary/80 p-5 mb-4 border border-border">
                            <MessageSquare className="w-8 h-8 text-primary opacity-60" />
                        </div>
                        <h3 className="text-base font-semibold text-foreground mb-1">Your Messages</h3>
                        <p className="text-xs text-muted-foreground max-w-sm">
                            Select a conversation from the sidebar or click &ldquo;+&rdquo; to start chatting with any colleague.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
