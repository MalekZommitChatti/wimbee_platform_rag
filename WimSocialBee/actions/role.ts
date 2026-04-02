"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export type CategoryFeatureKeys = 'allowed_tools' | 'allowed_prompts' | 'allowed_subcategories' | 'allowed_ask_wimbee';

export async function getCategoryAccesses() {
    const { data: categories, error } = await supabase
        .from('CategoryAccess')
        .select('*')
        .order('category');

    // If table doesn't exist yet, return empty list gracefully so app doesn't crash before migration
    if (error) {
        if (error.code === 'PGRST116' || error.message.includes('relation "public.CategoryAccess" does not exist') || error.code === '42P01') {
            console.warn("CategoryAccess table not found. Please run the SQL migration.");
            return [];
        }
        throw new Error(error.message);
    }

    return categories || [];
}

export async function updateCategoryAccess(
    category: string, 
    feature: CategoryFeatureKeys, 
    items: string[]
) {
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

    const { data, error } = await supabase
        .from('CategoryAccess')
        .update({
            [feature]: items,
            updated_at: new Date().toISOString()
        })
        .eq('category', category)
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/admin/roles");
    return data;
}

export async function getFeaturesForCategory(category: string) {
    const { data, error } = await supabase
        .from('CategoryAccess')
        .select('*')
        .eq('category', category)
        .single();
        
    if (error && error.code !== 'PGRST116') {
         console.warn(`Could not fetch permissions for category: ${category}`);
         return null;
    }
    return data;
}

/** Returns the CategoryAccess row for the currently logged-in user's category. */
export async function getAccessForCurrentUser() {
    const session = await auth();
    if (!session?.user) return null;

    const role = (session.user as any).role as string;
    // Admins have unrestricted access — return a sentinel
    if (role === "admin") return { _admin: true } as any;

    const category = (session.user as any).category || "Public";
    return await getFeaturesForCategory(category);
}
