"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function getNotifications() {
    const session = await auth();
    if (!session?.user?.email) return [];

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uError || !user) return [];

    const { data: notifications, error } = await supabase
        .from('Notification')
        .select('*')
        .eq('userId', user.id)
        .order('createdAt', { ascending: false });

    if (error) return [];

    return (notifications || []).map(n => ({
        id: n.id,
        type: n.type as "like" | "comment" | "mention" | "post" | "tool" | "prompt",
        content: n.content,
        timestamp: new Date(n.createdAt).toISOString(),
        read: n.read
    }));
}

export async function markNotificationAsRead(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { error } = await supabase
        .from('Notification')
        .update({ read: true })
        .eq('id', id);

    if (error) throw new Error(error.message);

    revalidatePath("/");
}

export async function markAllNotificationsAsRead() {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uError || !user) throw new Error("User not found");

    const { error } = await supabase
        .from('Notification')
        .update({ read: true })
        .eq('userId', user.id)
        .eq('read', false);

    if (error) throw new Error(error.message);

    revalidatePath("/");
}

export async function createNotification(userId: string, type: string, content: string) {
    const { data: n, error } = await supabase
        .from('Notification')
        .insert({
            id: crypto.randomUUID(),
            userId,
            type,
            content
        })
        .select()
        .single();

    if (error) {
        console.error("[CREATE_NOTIFICATION_ERROR]", error);
        throw new Error(error.message);
    }

    revalidatePath("/");
    return n;
}

export async function notifyAllUsers(type: "post" | "tool" | "prompt", content: string) {
    try {
        // 1. Get all users
        const { data: users, error: uError } = await supabase
            .from('User')
            .select('id');

        if (uError || !users) {
            console.error("Failed to fetch users for notification:", uError);
            return;
        }

        const session = await auth();
        const excludeUserId = (session?.user as any)?.id;

        // 2. Create notifications for each user (except the creator if session exists)
        const notifications = users
            .filter(u => u.id !== excludeUserId)
            .map(u => ({
                id: crypto.randomUUID(),
                userId: u.id,
                type,
                content
            }));

        if (notifications.length === 0) return;

        console.log(`[NOTIFY_ALL_USERS] Preparing to insert ${notifications.length} notifications...`);
        const { error: nError } = await supabase
            .from('Notification')
            .insert(notifications);

        if (nError) {
            console.error("[NOTIFY_ALL_USERS_ERROR]", nError);
        } else {
            console.log("[NOTIFY_ALL_USERS] Success");
        }

        revalidatePath("/");
    } catch (error) {
        console.error("[NOTIFY_ALL_USERS_CATCH]", error);
    }
}
