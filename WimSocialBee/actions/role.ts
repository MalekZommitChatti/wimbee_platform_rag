"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export type CategoryFeatureKeys = 'allowed_tools' | 'allowed_prompts' | 'allowed_subcategories' | 'allowed_ask_wimbee' | 'allowed_admin_pages';

const SECTION_PERMISSION_KEYS: Record<string, string> = {
    general: 'menu',
    menu: 'menu',
    productivity: 'tools',
    ai: 'tools',
    'ai & tools': 'tools',
    management: 'management',
    hr: 'people',
    people: 'people',
    'people system': 'people',
    recruitment: 'people',
    csr: 'csr',
    sales: 'sales',
    innovation: 'innovation',
    'innovation lab': 'innovation',
    administration: 'admin',
    tools: 'tools',
};

const ADMIN_PERMISSION_KEYS: Record<string, string> = {
    dashboard: 'admin.dashboard',
    users: 'admin.users',
    roles: 'admin.roles',
    groups: 'admin.groups',
    announcements: 'admin.announcements',
    moderation: 'admin.moderation',
    requests: 'admin.requests',
    settings: 'admin.settings',
};

function normalizePermissionList(value: unknown, mapping: Record<string, string>) {
    const values = Array.isArray(value)
        ? value
        : typeof value === 'string'
            ? (() => {
                try {
                    const parsed = JSON.parse(value);
                    return Array.isArray(parsed) ? parsed : [];
                } catch {
                    return [];
                }
            })()
            : [];

    return [...new Set(values
        .filter((item): item is string => typeof item === 'string')
        .map(item => mapping[item.trim().toLowerCase()] || item.trim().toLowerCase()))];
}

function normalizeAccessPayload<T extends Record<string, unknown>>(access: T): T {
    return {
        ...access,
        allowed_subcategories: normalizePermissionList(access.allowed_subcategories, SECTION_PERMISSION_KEYS),
        allowed_admin_pages: normalizePermissionList(access.allowed_admin_pages, ADMIN_PERMISSION_KEYS),
    };
}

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

    return (categories || []).map(category => normalizeAccessPayload(category));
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
    return data ? normalizeAccessPayload(data) : data;
}

export async function getFeaturesForCategory(category: string) {
    const { data, error } = await supabase
        .from('CategoryAccess')
        .select('*')
        .ilike('category', category.trim())
        .single();
        
    if (error && error.code !== 'PGRST116') {
         console.warn(`Could not fetch permissions for category: ${category}`);
         return null;
    }
    return data ? normalizeAccessPayload(data) : data;
}

/** Returns the CategoryAccess row for the currently logged-in user's category. */
export async function getAccessForCurrentUser() {
    const session = await auth();
    if (!session?.user?.email) return null;

    let role = (session.user as any).role as string;
    let category = (session.user as any).category as string;

    if (!role || !category) {
        const { data: dbUser } = await supabase
            .from('User')
            .select('role, category')
            .eq('email', session.user.email)
            .single();
        if (dbUser) {
            role = dbUser.role;
            category = dbUser.category || "Public";
        }
    }

    // Admins have unrestricted access — return a sentinel
    if ((role || "").toLowerCase() === "admin" || session.user.email.toLowerCase() === "admin@wimbee.com") return { _admin: true } as any;

    category = category || "Public";
    return await getFeaturesForCategory(category);
}

/**
 * Check access for a given permission key. Keys follow two patterns:
 *  - Normal sidebar sections: e.g. 'tools', 'management'
 *  - Admin page keys: prefixed with 'admin.', e.g. 'admin.users', 'admin.roles', 'admin.moderation'
 *
 * Returns true if the current user is allowed for that key.
 */
export async function hasAccessForKey(key: string) {
    const session = await auth();
    if (!session?.user?.email) return false;

    let role = (session.user as any).role as string;
    let category = (session.user as any).category as string;

    if (!role || !category) {
        const { data: dbUser } = await supabase
            .from('User')
            .select('role, category')
            .eq('email', session.user.email)
            .single();
        if (dbUser) {
            role = dbUser.role;
            category = dbUser.category || "Public";
        }
    }

    // Admin bypass: full access
    if ((role || "").toLowerCase() === "admin" || session.user.email.toLowerCase() === "admin@wimbee.com") return true;

    category = category || "Public";
    const features = await getFeaturesForCategory(category);
    if (!features) return false;

    // Admin pages: check allowed_admin_pages
    if (key.startsWith('admin.')) {
        let allowedAdmin = features.allowed_admin_pages || [];
        if (typeof allowedAdmin === 'string') {
            try { allowedAdmin = JSON.parse(allowedAdmin); } catch { allowedAdmin = []; }
        }
        if (!Array.isArray(allowedAdmin) || allowedAdmin.length === 0) return false; // default: admin pages not visible unless explicitly granted
        return allowedAdmin.includes(key);
    }

    // Normal sections: allowed_subcategories semantics (empty => visible)
    let allowedSubs = features.allowed_subcategories || [];
    if (typeof allowedSubs === 'string') {
        try { allowedSubs = JSON.parse(allowedSubs); } catch { allowedSubs = []; }
    }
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
