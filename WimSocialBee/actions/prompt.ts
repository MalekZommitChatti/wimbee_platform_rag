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
            user:User(id, name, jobTitle, image)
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

        try {
            const { sendEmailsForNewPrompt } = await import('@/actions/notification');
            await sendEmailsForNewPrompt({ id: prompt.id, title: data.title, description: data.content, href: `/prompts` });
        } catch (err) {
            console.error('[PROMPT_EMAIL_SEND_ERROR]', err);
        }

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
        .select('id, role, category')
        .eq('email', session.user.email)
        .single();

    if (uError || !user) throw new Error("User not found");

    const isOwner = prompt.authorId === user.id;
    const isAdmin = user.role === "admin";
    const isTopManagement = user.category === "Top Management";

    if (!isOwner && !isAdmin && !isTopManagement) {
        throw new Error("Unauthorized: Only the creator, Admin, or Top Management can delete this prompt.");
    }

    const { data: deletedPrompts, error } = await supabase
        .from('Prompt')
        .delete()
        .eq('id', id)
        .select('id');

    if (error) throw new Error(error.message);
    if (!deletedPrompts || deletedPrompts.length === 0) throw new Error("Unauthorized or prompt could not be deleted");

    revalidatePath("/prompts");
}

// ---------------------------------------------------------------------------
// Hashtag search
// ---------------------------------------------------------------------------

/**
 * Return prompts whose content or tags contain the given hashtag.
 *
 * Tags are stored as a comma-separated string, so we search both the
 * `content` column (ilike) and filter the `tags` string in JS.
 */
export async function getPromptsByHashtag(hashtag: string): Promise<any[]> {
    const normalised = hashtag.replace(/^#+/, "").toLowerCase();

    // Word-boundary guard so #AI doesn't match #AIML in content
    const boundary = new RegExp(
        `(?<![a-zA-Z0-9_])#${normalised}(?![a-zA-Z0-9_])`,
        "i"
    );

    const { data: prompts, error } = await supabase
        .from("Prompt")
        .select(`*, user:User(id, name, jobTitle, image)`)
        .order("createdAt", { ascending: false });

    if (error) throw new Error(error.message);

    const allPrompts = prompts || [];

    // Filter: match via content (word boundary) OR via tags CSV
    const filtered = allPrompts.filter((p: any) => {
        const inContent = boundary.test(p.content || "");
        const inTags = (p.tags || "")
            .split(",")
            .map((t: string) => t.trim().toLowerCase())
            .includes(normalised);
        return inContent || inTags;
    });

    // Apply role-based filtering (same logic as getPrompts)
    const session = await auth();
    if (session?.user && (session.user as any).role === "user") {
        const category = (session.user as any).category || "Public";
        const { getFeaturesForCategory } = await import("@/actions/role");
        const features = await getFeaturesForCategory(category);
        if (features && features.allowed_prompts) {
            return filtered.filter(
                (p: any) =>
                    features.allowed_prompts.includes(p.title) ||
                    features.allowed_prompts.includes(p.category)
            );
        }
    }

    return filtered;
}
