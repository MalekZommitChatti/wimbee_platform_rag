import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
} from "@/actions/notification";

export interface Notification {
    id: string;
    type: string;
    content: string;
    timestamp: string;
    read: boolean;
}

class NotificationService {
    async getAllNotifications(): Promise<Notification[]> {
        const notifications = await getNotifications();
        return notifications.map(n => ({
            id: n.id,
            type: n.type,
            content: n.content,
            timestamp: n.timestamp,
            read: n.read
        }));
    }

    async markAllAsRead(): Promise<void> {
        await markAllNotificationsAsRead();
    }

    async markAsRead(id: string): Promise<void> {
        await markNotificationAsRead(id);
    }
}

export const notificationService = new NotificationService();
