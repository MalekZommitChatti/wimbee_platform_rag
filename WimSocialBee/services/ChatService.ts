import {
    getOrCreateConversation,
    getConversations,
    getMessages,
    sendDirectMessage,
    markConversationAsRead,
    ConversationItem,
    DirectMessageItem
} from "@/actions/chat";

class ChatService {
    async getOrCreateConversation(partnerId: string): Promise<string> {
        return await getOrCreateConversation(partnerId);
    }

    async getConversations(): Promise<ConversationItem[]> {
        return await getConversations();
    }

    async getMessages(sessionId: string): Promise<DirectMessageItem[]> {
        return await getMessages(sessionId);
    }

    async sendMessage(sessionId: string, receiverId: string, content: string): Promise<DirectMessageItem> {
        return await sendDirectMessage(sessionId, receiverId, content);
    }

    async markAsRead(sessionId: string, partnerId: string): Promise<void> {
        await markConversationAsRead(sessionId, partnerId);
    }
}

export const chatService = new ChatService();
export type { ConversationItem, DirectMessageItem };
