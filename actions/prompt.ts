"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { notifyAllUsers } from "./notification";

export async function getPrompts() {
    const { data: prompts, error } = await supabase
        .from('Prompt')
        .select(`
            *,
            user:User(*)
        `)
        .order('createdAt', { ascending: false });

    if (error) throw new Error(error.message);
    const allPrompts = prompts || [];

    // Filter prompts based on user's category
    const session = await auth();
    
    if (session?.user && (session.user as any).role === "user") {
        const category = (session.user as any).category || "Public";
        const { getFeaturesForCategory } = await import("@/actions/role");
        const features = await getFeaturesForCategory(category);

        // If features config exists, filter the prompts based on allowed_prompts list
        if (features && features.allowed_prompts) {
            return allPrompts.filter(p =>
                features.allowed_prompts.includes(p.title) ||
                features.allowed_prompts.includes(p.category)
            );
        }
    }

    return allPrompts;
}

export async function createPrompt(data: {
    title: string;
    content: string;
    category: string;
    tags: string;
}) {
    try {
        const session = await auth();
        if (!session?.user?.email) throw new Error("Not authenticated");

        const { data: user, error: uError } = await supabase
            .from('User')
            .select('id')
            .eq('email', session.user.email)
            .single();

        if (uError || !user) throw new Error("User not found");

        const { data: prompt, error } = await supabase
            .from('Prompt')
            .insert({
                id: crypto.randomUUID(),
                ...data,
                authorId: user.id,
                updatedAt: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error("[CREATE_PROMPT_ERROR]", error);
            throw new Error(error.message);
        }

        // Notify all users about the new prompt
        await notifyAllUsers("prompt", `New AI Prompt available: ${data.title}`);

        revalidatePath("/prompts");
        return prompt;
    } catch (err: any) {
        throw new Error(err.message || "Failed to create prompt");
    }
}

export async function updatePrompt(id: string, data: Partial<{
    title: string;
    content: string;
    category: string;
    tags: string;
}>) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: prompt, error: pError } = await supabase
        .from('Prompt')
        .select('authorId')
        .eq('id', id)
        .single();

    if (pError || !prompt) throw new Error("Prompt not found");

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (uError || !user || (prompt.authorId !== user.id && user.role !== "admin")) {
        throw new Error("Unauthorized");
    }

    const { data: updated, error } = await supabase
        .from('Prompt')
        .update({
            ...data,
            updatedAt: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
        
    if (error) throw new Error(error.message);

    revalidatePath("/prompts");
    return updated;
}

export async function deletePrompt(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: prompt, error: pError } = await supabase
        .from('Prompt')
        .select('authorId')
        .eq('id', id)
        .single();

    if (pError || !prompt) throw new Error("Prompt not found");

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (uError || !user || (prompt.authorId !== user.id && user.role !== "admin")) {
        throw new Error("Unauthorized");
    }

    const { error } = await supabase
        .from('Prompt')
        .delete()
        .eq('id', id);

    if (error) throw new Error(error.message);

    revalidatePath("/prompts");
}
