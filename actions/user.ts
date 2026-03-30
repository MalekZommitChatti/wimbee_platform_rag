"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function getUsers() {
    const { data: users, error } = await supabase
        .from('User')
        .select('*')
        .order('createdAt', { ascending: false });

    if (error) throw new Error(error.message);

    return (users || []).map(user => ({
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    }));
}

export async function getUserById(id: string) {
    const { data: user, error } = await supabase
        .from('User')
        .select('*')
        .eq('id', id)
        .single();

    if (error && error.code !== 'PGRST116') throw new Error(error.message); // PGRST116 is not found
    if (!user) return null;

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function getUserByEmail(email: string) {
    const { data: user, error } = await supabase
        .from('User')
        .select('*')
        .eq('email', email)
        .single();

    if (error && error.code !== 'PGRST116') throw new Error(error.message);
    if (!user) return null;

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function createUser(userData: {
    email: string;
    name: string;
    role: string;
    category?: string;
    jobTitle: string;
    image?: string;
    password?: string;
}) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser || currentUser.role !== "admin") {
        throw new Error("Unauthorized - Admin only");
    }

    const { data: user, error } = await supabase
        .from('User')
        .insert({
            email: userData.email,
            name: userData.name,
            role: userData.role,
            category: userData.category || 'Public',
            jobTitle: userData.jobTitle,
            image: userData.image,
            password: userData.password || null,
            emailVerified: null,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/admin/users");

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function updateUser(id: string, updates: {
    name?: string;
    category?: string;
    jobTitle?: string;
    image?: string;
}) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    // Check if user is updating their own profile or is admin
    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser) throw new Error("User not found");

    if (currentUser.id !== id && currentUser.role !== "admin") {
        console.error(`[UPDATE_USER] Unauthorized: Current ID ${currentUser.id} does not match target ID ${id}`);
        throw new Error("Unauthorized");
    }

    const { data: user, error } = await supabase
        .from('User')
        .update({
            ...(updates.name && { name: updates.name }),
            ...(updates.jobTitle && { jobTitle: updates.jobTitle }),
            ...(updates.image && { image: updates.image }),
            ...(updates.category && { category: updates.category }),
            updatedAt: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/profile");
    revalidatePath("/admin/users");

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function deleteUser(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser || currentUser.role !== "admin") {
        throw new Error("Unauthorized - Admin only");
    }

    // Prevent deleting yourself
    if (currentUser.id === id) {
        throw new Error("Cannot delete your own account");
    }

    const { error } = await supabase
        .from('User')
        .delete()
        .eq('id', id);
        
    if (error) throw new Error(error.message);

    revalidatePath("/admin/users");
}

export async function getCurrentUser() {
    const session = await auth();
    if (!session?.user?.email) return null;

    const { data: user, error } = await supabase
        .from('User')
        .select('*')
        .eq('email', session.user.email)
        .single();

    if (error || !user) return null;

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}
export async function updateCurrentUserProfile(updates: {
    name?: string;
    jobTitle?: string;
    image?: string;
}) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error } = await supabase
        .from('User')
        .update({
            ...(updates.name && { name: updates.name }),
            ...(updates.jobTitle && { jobTitle: updates.jobTitle }),
            ...(updates.image && { image: updates.image }),
            updatedAt: new Date().toISOString()
        })
        .eq('email', session.user.email)
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/profile");
    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}
