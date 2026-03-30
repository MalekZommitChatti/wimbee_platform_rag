"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function getPosts() {
    const session = await auth();
    const currentUserId = (session?.user as any)?.id;

    const { data: posts, error } = await supabase
        .from('Post')
        .select(`
            id,
            content,
            image,
            createdAt,
            author:User(name, jobTitle, image, email),
            likes:Like(userId),
            comments:Comment(count)
        `)
        .order('createdAt', { ascending: false });

    if (error) {
        console.error("[GET_POSTS] Error:", error);
        throw new Error(error.message);
    }

    return (posts || []).map((post: any) => ({
        id: post.id,
        author: {
            name: post.author?.name || "Unknown",
            role: post.author?.jobTitle || "Employee",
            avatar: post.author?.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.author?.email}`,
        },
        content: post.content,
        timestamp: new Date(post.createdAt).toLocaleString(),
        likes: post.likes?.length || 0,
        hasLiked: currentUserId ? post.likes?.some((l: any) => l.userId === currentUserId || l.authorId === currentUserId) : false,
        comments: post.comments?.[0]?.count || 0,
        image: post.image || undefined,
        createdAt: new Date(post.createdAt)
    }));
}

export async function createPost(content: string, image?: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uError || !user) throw new Error("User not found");

    const { data: post, error } = await supabase
        .from('Post')
        .insert({
            content,
            image,
            authorId: user.id,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/");
    return post;
}

export async function deletePost(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: post, error: pError } = await supabase
        .from('Post')
        .select(`
            id,
            author:User(email)
        `)
        .eq('id', id)
        .single();

    if (pError || !post) throw new Error("Post not found");

    // Check ownership
    if ((post.author as any)?.email !== session.user.email) {
        throw new Error("Unauthorized");
    }

    const { error } = await supabase
        .from('Post')
        .delete()
        .eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath("/");
}

export async function updatePost(id: string, content: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: post, error: pError } = await supabase
        .from('Post')
        .select(`
            id,
            author:User(email)
        `)
        .eq('id', id)
        .single();

    if (pError || !post || (post.author as any)?.email !== session.user.email) {
        throw new Error("Unauthorized");
    }

    const { error } = await supabase
        .from('Post')
        .update({ 
            content,
            updatedAt: new Date().toISOString()
        })
        .eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath("/");
}
export async function toggleLike(postId: string) {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const userId = (session.user as any).id;
    console.log(`[TOGGLE_LIKE] Post: ${postId}, User: ${userId}`);

    const { data: existing, error: eError } = await supabase
        .from('Like')
        .select('*')
        .eq('postId', postId)
        .eq('userId', userId)
        .single();

    if (eError && eError.code !== 'PGRST116') { // PGRST116 is "not found"
        console.error("[TOGGLE_LIKE] Fetch error:", eError);
    }

    if (existing) {
        console.log("[TOGGLE_LIKE] Deleting existing like:", existing.id);
        const { error } = await supabase
            .from('Like')
            .delete()
            .eq('id', existing.id);
        if (error) console.error("[TOGGLE_LIKE] Delete error:", error);
    } else {
        console.log("[TOGGLE_LIKE] Creating new like...");
        const { error } = await supabase
            .from('Like')
            .insert({ id: crypto.randomUUID(), postId, userId });
        if (error) {
            console.error("[TOGGLE_LIKE] Insert error (userId):", error);
            // Try authorId if userId fails?
            if (error.message.includes("userId")) {
                const { error: error2 } = await supabase
                    .from('Like')
                    .insert({ id: crypto.randomUUID(), postId, authorId: userId });
                if (error2) console.error("[TOGGLE_LIKE] Insert error (authorId):", error2);
            }
        }
    }

    revalidatePath("/");
}

export async function addComment(postId: string, content: string) {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const { data, error } = await supabase
        .from('Comment')
        .insert({
            id: crypto.randomUUID(),
            postId,
            authorId: (session.user as any).id,
            content,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/");
    return data;
}

export async function getComments(postId: string) {
    const { data: comments, error } = await supabase
        .from('Comment')
        .select(`
            id,
            content,
            createdAt,
            author:User(name, image)
        `)
        .eq('postId', postId)
        .order('createdAt', { ascending: true });

    if (error) throw new Error(error.message);

    return (comments || []).map((c: any) => ({
        id: c.id,
        text: c.content,
        author: c.author?.name || "Unknown",
        avatar: c.author?.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.id}`,
        time: new Date(c.createdAt).toLocaleDateString()
    }));
}
