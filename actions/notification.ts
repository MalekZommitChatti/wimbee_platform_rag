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
        type: n.type as "like" | "comment" | "mention",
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
            userId,
            type,
            content
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/");
    return n;
}
