"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function getChatHistory(limit = 50) {
    const session = await auth();
    if (!session?.user?.email) return [];

    // 1. Get User ID
    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) {
        console.error("[CHAT_ACTION] User not found:", userError);
        return [];
    }

    // 2. Fetch Messages
    const { data: messages, error } = await supabase
        .from('ChatMessage')
        .select('*')
        .eq('userId', user.id)
        .order('createdAt', { ascending: true })
        .limit(limit);

    if (error) {
        console.error("[CHAT_ACTION] Error fetching messages:", error.message);
        return [];
    }

    return (messages || []).map(msg => ({
        id: msg.id,
        role: msg.role as "user" | "model",
        content: msg.content,
        createdAt: msg.createdAt
    }));
}

export async function saveChatMessage(role: "user" | "model", content: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    // 1. Get User ID
    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) throw new Error("User not found");

    // 2. Insert Message
    const { data, error } = await supabase
        .from('ChatMessage')
        .insert({
            userId: user.id,
            role,
            content,
            createdAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    return data;
}

export async function clearChatHistory() {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) throw new Error("User not found");

    const { error } = await supabase
        .from('ChatMessage')
        .delete()
        .eq('userId', user.id);

    if (error) throw new Error(error.message);

    revalidatePath("/ai-tools/assistant");
}
