"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function getChatSessions() {
    const session = await auth();
    if (!session?.user?.email) return [];

    const { data: user } = await supabase.from('User').select('id').eq('email', session.user.email).single();
    if (!user) return [];

    const { data: sessions, error } = await supabase
        .from('chatsession')
        .select('*')
        .eq('userid', user.id)
        .order('createdat', { ascending: false });

    if (error) {
        console.error("[CHAT_ACTION] Error fetching sessions:", error.message);
        return [];
    }

    return (sessions || []).map((s: any) => ({
        ...s,
        id: s.sessionid
    }));
}

export async function createChatSession(title: string = "Nouvelle discussion") {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user } = await supabase.from('User').select('id').eq('email', session.user.email).single();
    if (!user) throw new Error("User not found");

    const { data, error } = await supabase
        .from('chatsession')
        .insert({ userid: user.id, title })
        .select()
        .single();

    if (error) throw new Error(error.message);
    return { ...data, id: data.sessionid };
}

export async function getChatHistory(sessionid: string, limit = 50) {
    const session = await auth();
    if (!session?.user?.email) return [];

    const { data: messages, error } = await supabase
        .from('ChatMessage')
        .select('*')
        .eq('sessionid', sessionid)
        .order('createdAt', { ascending: true })
        .limit(limit);

    if (error) {
        console.error("[CHAT_ACTION] Error fetching messages:", error.message);
        return [];
    }

    return (messages || []).map(msg => ({
        id: msg.id,
        role: msg.role as "user" | "model" | "assistant",
        content: msg.content,
        createdAt: msg.createdAt,
        sources: msg.sources || []
    }));
}

export async function saveChatMessage(
    role: "user" | "model" | "assistant",
    content: string,
    sessionid: string,
    sources: any[] = []
) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user } = await supabase.from('User').select('id').eq('email', session.user.email).single();
    if (!user) throw new Error("User not found");

    const { data, error } = await supabase
        .from('ChatMessage')
        .insert({
            userId: user.id,
            sessionid: sessionid,
            role,
            content,
            sources: sources.length > 0 ? sources : null,
            createdAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data;
}

export async function deleteChatSession(sessionid: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    // 1. Delete all messages associated with this session first to satisfy foreign key constraints
    const { error: msgError } = await supabase
        .from('ChatMessage')
        .delete()
        .eq('sessionid', sessionid);

    if (msgError) {
        console.error("[CHAT_ACTION] Error deleting messages:", msgError.message);
        throw new Error(msgError.message);
    }

    // 2. Then delete the session
    const { error } = await supabase
        .from('chatsession')
        .delete()
        .eq('sessionid', sessionid);

    if (error) throw new Error(error.message);

    // Clear Redis memory in Python RAG Backend
    try {
        await fetch("http://localhost:5001/api/clear_memory", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                user_id: session.user.email,
                session_id: sessionid
            })
        });
    } catch (e) {
        console.error("[CHAT_ACTION] Failed to clear Redis memory:", e);
    }

    revalidatePath("/ai-tools/assistant");
}
