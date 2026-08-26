import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotifications
} from "@/actions/notification";

export interface Notification {
    id: string;
    type: string;
    content: string;
    postId?: string;
    link?: string;
    actorName?: string;
    actorAvatar?: string;
    conversationId?: string;
    senderId?: string;
    messageId?: string;
    timestamp: string;
    read: boolean;
}

class NotificationService {
    async getAllNotifications(): Promise<Notification[]> {
        const notifications = (await getNotifications()) as Notification[];
        return notifications
            .filter((n: Notification) => n.type !== "chat")
            .map((n: Notification) => ({
                id: n.id,
                type: n.type,
                content: n.content,
                postId: n.postId,
                link: n.link,
                actorName: n.actorName,
                actorAvatar: n.actorAvatar,
                conversationId: n.conversationId,
                senderId: n.senderId,
                messageId: n.messageId,
                timestamp: n.timestamp,
                read: n.read
            }));
    }

    async getNotificationsPage(offset: number, limit: number): Promise<{ notifications: Notification[]; hasMore: boolean }> {
        const result = (await getNotifications({ offset, limit })) as { notifications: Notification[]; hasMore: boolean } | Notification[];
        const notifications: Notification[] = Array.isArray(result) ? result : result.notifications;
        return {
            notifications: notifications
                .filter((n: Notification) => n.type !== "chat")
                .map((n: Notification) => ({
                    id: n.id,
                    type: n.type,
                    content: n.content,
                    postId: n.postId,
                    link: n.link,
                    actorName: n.actorName,
                    actorAvatar: n.actorAvatar,
                    conversationId: n.conversationId,
                    senderId: n.senderId,
                    messageId: n.messageId,
                    timestamp: n.timestamp,
                    read: n.read
                })),
            hasMore: Array.isArray(result) ? false : result.hasMore
        };
    }

    async deleteSelected(notificationIds: string[]): Promise<void> {
        await deleteNotifications(notificationIds);
    }

    async markAllAsRead(): Promise<void> {
        await markAllNotificationsAsRead();
    }

    async markAsRead(id: string): Promise<void> {
        await markNotificationAsRead(id);
    }
}

export const notificationService = new NotificationService();
