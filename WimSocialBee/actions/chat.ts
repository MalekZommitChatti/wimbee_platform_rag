"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { calculatePresence } from "@/lib/privacy";

/* ==========================================================================
   DIRECT 1-TO-1 MESSAGING TYPES & ACTIONS
   ========================================================================== */

export interface DirectMessageItem {
    id: string;
    conversationId: string;
    senderId: string;
    receiverId: string;
    content: string;
    read: boolean;
    createdAt: string;
}

export interface ConversationItem {
    id: string;
    partnerId: string;
    partnerName: string;
    partnerAvatar: string;
    partnerRole?: string;
    partnerIsOnline: boolean;
    partnerLastActive: string | null;
    lastMessage: string;
    lastMessageTime: string;
    unreadCount: number;
}

/**
 * Get or create a 1-to-1 conversation session between the authenticated user and target user
 */
export async function getOrCreateConversation(partnerId: string): Promise<string> {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const currentUserId = (session.user as any).id;
    if (!currentUserId) throw new Error("Current user ID not found");
    if (currentUserId === partnerId) throw new Error("Cannot start conversation with yourself");

    // Search for existing conversation session in either direction
    const { data: existing1 } = await supabase
        .from('chatsession')
        .select('sessionid')
        .eq('userid', currentUserId)
        .eq('title', `DM:${partnerId}`)
        .limit(1)
        .single();

    if (existing1?.sessionid) {
        return existing1.sessionid;
    }

    const { data: existing2 } = await supabase
        .from('chatsession')
        .select('sessionid')
        .eq('userid', partnerId)
        .eq('title', `DM:${currentUserId}`)
        .limit(1)
        .single();

    if (existing2?.sessionid) {
        return existing2.sessionid;
    }

    // Create new conversation session
    const newSessionId = crypto.randomUUID();
    const { data, error } = await supabase
        .from('chatsession')
        .insert({
            sessionid: newSessionId,
            userid: currentUserId,
            title: `DM:${partnerId}`
        })
        .select('sessionid')
        .single();

    if (error) {
        console.error("[CREATE_CONVERSATION_ERROR]", error);
        throw new Error(error.message);
    }

    return data.sessionid;
}

/**
 * Get all conversations for the authenticated user with unread counts and partner info
 */
export async function getConversations(): Promise<ConversationItem[]> {
    const session = await auth();
    if (!session?.user) return [];

    const currentUserId = (session.user as any).id;
    if (!currentUserId) return [];

    // Find all sessions where current user is user1 or title is DM:currentUserId
    const { data: sessions1 } = await supabase
        .from('chatsession')
        .select('sessionid, userid, title, createdat')
        .eq('userid', currentUserId)
        .like('title', 'DM:%');

    const { data: sessions2 } = await supabase
        .from('chatsession')
        .select('sessionid, userid, title, createdat')
        .eq('title', `DM:${currentUserId}`);

    const allSessions = [...(sessions1 || []), ...(sessions2 || [])];
    if (allSessions.length === 0) return [];

    // Get unique partners
    const partnerIds = new Set<string>();
    const sessionMap = new Map<string, { sessionId: string; partnerId: string }>();

    for (const s of allSessions) {
        let partnerId = "";
        if (s.userid === currentUserId) {
            partnerId = s.title.replace("DM:", "");
        } else {
            partnerId = s.userid;
        }

        if (partnerId && partnerId !== currentUserId) {
            partnerIds.add(partnerId);
            sessionMap.set(s.sessionid, { sessionId: s.sessionid, partnerId });
        }
    }

    if (partnerIds.size === 0) return [];

    // Fetch user details for all partners
    const { data: users } = await supabase
        .from('User')
        .select('id, name, image, role, lastActiveAt, privacy:user_privacy_settings(show_online_status, show_last_active)')
        .in('id', Array.from(partnerIds));

    const userMap = new Map((users || []).map(u => [u.id, u]));

    const conversationList: ConversationItem[] = [];

    // For each session, fetch messages to compute last message and unread count
    for (const [sessionId, { partnerId }] of sessionMap.entries()) {
        const partner = userMap.get(partnerId);
        if (!partner) continue;

        const { data: messages } = await supabase
            .from('ChatMessage')
            .select('id, userId, role, content, sources, createdAt')
            .eq('sessionid', sessionId)
            .order('createdAt', { ascending: false });

        const msgList = messages || [];
        const lastMsg = msgList[0];

        // Unread messages sent by partner to current user
        const unreadCount = msgList.filter(m => {
            if (m.userId === partnerId) {
                try {
                    const parsed = JSON.parse(m.sources || "{}");
                    return !parsed.read;
                } catch {
                    return true;
                }
            }
            return false;
        }).length;

        const privacy = Array.isArray(partner.privacy) ? partner.privacy[0] : partner.privacy;
        const presence = calculatePresence(partner.lastActiveAt, privacy);
        console.info("[CHAT_PRESENCE]", {
            viewerId: currentUserId,
            targetUserId: partner.id,
            hasLastActiveAt: Boolean(partner.lastActiveAt),
            showOnlineStatus: privacy?.show_online_status ?? true,
            showLastActive: privacy?.show_last_active ?? true,
            isOnline: presence.isOnline,
            hasLastActive: Boolean(presence.lastActive),
        });

        conversationList.push({
            id: sessionId,
            partnerId: partner.id,
            partnerName: partner.name || "User",
            partnerAvatar: partner.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${partner.id}`,
            partnerRole: partner.role || "Colleague",
            partnerIsOnline: presence.isOnline,
            partnerLastActive: presence.lastActive,
            lastMessage: lastMsg?.content || "No messages yet",
            lastMessageTime: lastMsg?.createdAt || new Date().toISOString(),
            unreadCount
        });
    }

    // Sort by latest message time descending
    return conversationList.sort((a, b) => new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime());
}

/**
 * Get all messages for a conversation session
 */
export async function getMessages(sessionId: string): Promise<DirectMessageItem[]> {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const currentUserId = (session.user as any).id;
    if (!currentUserId) throw new Error("User ID not found");

    // Security check: verify session participant
    const { data: chatSession } = await supabase
        .from('chatsession')
        .select('sessionid, userid, title')
        .eq('sessionid', sessionId)
        .single();

    if (!chatSession) throw new Error("Conversation not found");

    const isParticipant = chatSession.userid === currentUserId || chatSession.title === `DM:${currentUserId}`;
    if (!isParticipant) {
        throw new Error("Unauthorized");
    }

    const { data: messages, error } = await supabase
        .from('ChatMessage')
        .select('id, sessionid, userId, role, content, sources, createdAt')
        .eq('sessionid', sessionId)
        .order('createdAt', { ascending: true });

    if (error) {
        console.error("[GET_MESSAGES_ERROR]", error);
        throw new Error(error.message);
    }

    return (messages || []).map(m => {
        let isRead = false;
        try {
            const parsed = JSON.parse(m.sources || "{}");
            isRead = !!parsed.read;
        } catch {
            isRead = false;
        }

        return {
            id: m.id,
            conversationId: m.sessionid,
            senderId: m.userId,
            receiverId: m.role,
            content: m.content,
            read: isRead,
            createdAt: m.createdAt
        };
    });
}

/**
 * Send a direct message
 */
export async function sendDirectMessage(sessionId: string, receiverId: string, content: string): Promise<DirectMessageItem> {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const currentUserId = (session.user as any).id;
    const senderName = session.user.name || "Colleague";
    const senderAvatar = (session.user as any)?.image || (session.user as any)?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUserId}`;
    if (!currentUserId) throw new Error("User ID not found");

    const messageId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const { error } = await supabase
        .from('ChatMessage')
        .insert({
            id: messageId,
            sessionid: sessionId,
            userId: currentUserId,
            role: receiverId,
            content,
            sources: JSON.stringify({ read: false, senderName }),
            createdAt
        });

    if (error) {
        console.error("[SEND_MESSAGE_ERROR]", error);
        throw new Error(error.message);
    }

    const messageItem: DirectMessageItem = {
        id: messageId,
        conversationId: sessionId,
        senderId: currentUserId,
        receiverId,
        content,
        read: false,
        createdAt
    };

    // 1. Broadcast to the conversation channel in realtime
    try {
        const convChannel = supabase.channel(`chat-conversation-${sessionId}`);
        await convChannel.send({
            type: 'broadcast',
            event: 'new-message',
            payload: messageItem
        });
        await supabase.removeChannel(convChannel);
    } catch (e) {
        console.error("[REALTIME_CONV_BROADCAST_ERROR]", e);
    }

    // 2. Broadcast to receiver's user channel (for notification & unread count)
    try {
        const userChannel = supabase.channel(`user-chat-${receiverId}`);
        await userChannel.send({
            type: 'broadcast',
            event: 'incoming-direct-message',
            payload: {
                ...messageItem,
                senderName,
                senderAvatar
            }
        });
        await supabase.removeChannel(userChannel);
    } catch (e) {
        console.error("[REALTIME_USER_BROADCAST_ERROR]", e);
    }

    return messageItem;
}

/**
 * Mark messages in a conversation as read
 */
export async function markConversationAsRead(sessionId: string, partnerId: string): Promise<void> {
    const session = await auth();
    if (!session?.user) return;

    const currentUserId = (session.user as any).id;
    if (!currentUserId) return;

    // Find all unread messages where sender is partnerId
    const { data: messages } = await supabase
        .from('ChatMessage')
        .select('id, sources')
        .eq('sessionid', sessionId)
        .eq('userId', partnerId);

    if (!messages || messages.length === 0) return;

    const unreadIds = messages.filter(m => {
        try {
            return !JSON.parse(m.sources || "{}").read;
        } catch {
            return true;
        }
    }).map(m => m.id);

    if (unreadIds.length === 0) return;

    // Update messages to read = true
    const { error } = await supabase
        .from('ChatMessage')
        .update({
            sources: JSON.stringify({ read: true, readAt: new Date().toISOString() })
        })
        .in('id', unreadIds);

    if (!error) {
        // Broadcast read receipt to sender
        try {
            const convChannel = supabase.channel(`chat-conversation-${sessionId}`);
            await convChannel.send({
                type: 'broadcast',
                event: 'messages-read',
                payload: {
                    sessionId,
                    readBy: currentUserId,
                    messageIds: unreadIds
                }
            });
            await supabase.removeChannel(convChannel);
        } catch (e) {
            console.error("[REALTIME_READ_RECEIPT_ERROR]", e);
        }
    }
}

/* ==========================================================================
   AI ASSISTANT / CHATBOT SESSIONS & HISTORY ACTIONS
   ========================================================================== */

export async function createChatSession(title: string = "Nouvelle discussion") {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Not authenticated");

    const sessionId = crypto.randomUUID();
    const { data, error } = await supabase
        .from('chatsession')
        .insert({
            sessionid: sessionId,
            userid: session.user.id,
            title
        })
        .select()
        .single();

    if (error) {
        console.error("[CREATE_AI_SESSION_ERROR]", error);
        throw new Error(error.message);
    }
    return data;
}

export async function getChatSessions() {
    const session = await auth();
    if (!session?.user?.id) return [];

    const { data, error } = await supabase
        .from('chatsession')
        .select('*')
        .eq('userid', session.user.id)
        .not('title', 'like', 'DM:%')
        .order('createdat', { ascending: false });

    if (error) {
        console.error("[GET_AI_SESSIONS_ERROR]", error);
        return [];
    }
    return data || [];
}

export async function deleteChatSession(sessionId: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Not authenticated");

    await supabase
        .from('ChatMessage')
        .delete()
        .eq('sessionid', sessionId);

    const { error } = await supabase
        .from('chatsession')
        .delete()
        .eq('sessionid', sessionId)
        .eq('userid', session.user.id);

    if (error) {
        console.error("[DELETE_AI_SESSION_ERROR]", error);
        throw new Error(error.message);
    }
    return { success: true };
}

export async function getChatHistory(sessionId: string, limit: number = 50) {
    const session = await auth();
    if (!session?.user?.id) return [];

    const { data, error } = await supabase
        .from('ChatMessage')
        .select('*')
        .eq('sessionid', sessionId)
        .order('createdAt', { ascending: true })
        .limit(limit);

    if (error) {
        console.error("[GET_AI_HISTORY_ERROR]", error);
        return [];
    }
    return data || [];
}

export async function saveChatMessage(sessionId: string, role: string, content: string, sources: any = null) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Not authenticated");

    const messageId = crypto.randomUUID();
    const { data, error } = await supabase
        .from('ChatMessage')
        .insert({
            id: messageId,
            sessionid: sessionId,
            userId: session.user.id,
            role,
            content,
            sources: typeof sources === 'string' ? sources : JSON.stringify(sources)
        })
        .select()
        .single();

    if (error) {
        console.error("[SAVE_AI_MESSAGE_ERROR]", error);
        throw new Error(error.message);
    }
    return data;
}
