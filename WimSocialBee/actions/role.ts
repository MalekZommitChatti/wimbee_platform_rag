"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export type CategoryFeatureKeys = 'allowed_tools' | 'allowed_prompts' | 'allowed_subcategories' | 'allowed_ask_wimbee' | 'allowed_admin_pages';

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

    // Ensure items is an array (defensive) and write explicitly to jsonb columns
    const payload: any = {
        updated_at: new Date().toISOString()
    };
    payload[feature] = items || [];

    const { data, error } = await supabase
        .from('CategoryAccess')
        .update(payload)
        .eq('category', category)
        .select()
        .single();

    if (error) {
        // Surface DB errors clearly for caller
        console.error("[updateCategoryAccess] Supabase update error:", error.message);
        throw new Error(error.message || 'Failed to update category access');
    }

    // Revalidate admin roles page so server-rendered copies are refreshed
    try { revalidatePath("/admin/roles"); } catch (e) { /* non-fatal */ }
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

/**
 * Check access for a given permission key. Keys follow two patterns:
 *  - Normal sidebar sections: e.g. 'tools', 'management'
 *  - Admin page keys: prefixed with 'admin.', e.g. 'admin.users', 'admin.roles'
 *
 * Returns true if the current user is allowed for that key.
 */
export async function hasAccessForKey(key: string) {
    const session = await auth();
    if (!session?.user) return false;

    const role = (session.user as any).role as string;
    // Admin bypass: full access
    if (role === "admin") return true;

    const category = (session.user as any).category || "Public";
    const features = await getFeaturesForCategory(category);
    if (!features) return false;

    // Admin pages: check allowed_admin_pages
    if (key.startsWith('admin.')) {
        const allowedAdmin: string[] = features.allowed_admin_pages || [];
        if (!Array.isArray(allowedAdmin) || allowedAdmin.length === 0) return false; // default: admin pages not visible unless explicitly granted
        return allowedAdmin.includes(key);
    }

    // Normal sections: allowed_subcategories semantics (empty => visible)
    const allowedSubs: string[] = features.allowed_subcategories || [];
    if (!Array.isArray(allowedSubs) || allowedSubs.length === 0) return true;
    return allowedSubs.includes(key);
}

/**
 * Server-side guard used by server components/pages. Return true when allowed.
 */
export async function checkAccessOrAdmin(key: string) {
    const ok = await hasAccessForKey(key);
    return ok;
}
