"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

// ── Privacy Settings ────────────────────────────────────────────────────────
export interface PrivacySettings {
    profile_visibility: "public" | "connections" | "none";
    post_visibility: "public" | "connections";
    email_visibility: "public" | "connections" | "none";
    phone_visibility: "public" | "connections" | "none";
    connections_visibility: "public" | "connections" | "none";
    who_can_mention: "everyone" | "connections" | "none";
    who_can_connect: "everyone" | "none";
    show_online_status: boolean;
    show_last_active: boolean;
    search_visibility: boolean;
}

const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
    profile_visibility: "public",
    post_visibility: "public",
    email_visibility: "public",
    phone_visibility: "connections",
    connections_visibility: "public",
    who_can_mention: "everyone",
    who_can_connect: "everyone",
    show_online_status: true,
    show_last_active: true,
    search_visibility: true,
};

export async function getPrivacySettings(): Promise<PrivacySettings> {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (!user) return DEFAULT_PRIVACY_SETTINGS;

    const { data, error } = await supabase
        .from('user_privacy_settings')
        .select('*')
        .eq('user_id', user.id)
        .single();

    if (error || !data) {
        return DEFAULT_PRIVACY_SETTINGS;
    }

    return {
        profile_visibility: data.profile_visibility || "public",
        post_visibility: data.post_visibility || "public",
        email_visibility: data.email_visibility || "public",
        phone_visibility: data.phone_visibility || "connections",
        connections_visibility: data.connections_visibility || "public",
        who_can_mention: data.who_can_mention || "everyone",
        who_can_connect: data.who_can_connect || "everyone",
        show_online_status: data.show_online_status ?? true,
        show_last_active: data.show_last_active ?? true,
        search_visibility: data.search_visibility ?? true,
    };
}

export async function updatePrivacySettings(settings: Partial<PrivacySettings>) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uErr } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uErr || !user) throw new Error("User not found");

    const payload = {
        user_id: user.id,
        ...settings,
        updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from('user_privacy_settings')
        .upsert(payload, { onConflict: 'user_id' })
        .select()
        .single();

    if (error) {
        console.error("[updatePrivacySettings] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/settings");
    return data;
}

// ── Security Settings ────────────────────────────────────────────────────────
export interface SecuritySettings {
    two_factor_enabled: boolean;
    security_email_alerts: boolean;
    new_login_alerts: boolean;
    password_change_alerts: boolean;
    last_password_change?: string | null;
}

const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
    two_factor_enabled: false,
    security_email_alerts: true,
    new_login_alerts: true,
    password_change_alerts: true,
    last_password_change: null,
};

export async function getSecuritySettings(): Promise<SecuritySettings> {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (!user) return DEFAULT_SECURITY_SETTINGS;

    const { data, error } = await supabase
        .from('user_security_settings')
        .select('*')
        .eq('user_id', user.id)
        .single();

    if (error || !data) {
        return DEFAULT_SECURITY_SETTINGS;
    }

    return {
        two_factor_enabled: data.two_factor_enabled ?? false,
        security_email_alerts: data.security_email_alerts ?? true,
        new_login_alerts: data.new_login_alerts ?? true,
        password_change_alerts: data.password_change_alerts ?? true,
        last_password_change: data.last_password_change || null,
    };
}

export async function updateSecuritySettings(settings: Partial<SecuritySettings>) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uErr } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uErr || !user) throw new Error("User not found");

    const payload = {
        user_id: user.id,
        ...settings,
        updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from('user_security_settings')
        .upsert(payload, { onConflict: 'user_id' })
        .select()
        .single();

    if (error) {
        console.error("[updateSecuritySettings] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/settings");
    return data;
}

/** Change User Password securely */
export async function changeUserPassword(currentPassword: string, newPassword: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    if (!currentPassword || !newPassword) {
        throw new Error("Please fill in both current and new passwords.");
    }

    if (newPassword.length < 6) {
        throw new Error("New password must be at least 6 characters long.");
    }

    const { data: user, error } = await supabase
        .from('User')
        .select('id, password')
        .eq('email', session.user.email)
        .single();

    if (error || !user) throw new Error("User account not found");

    if (user.password && user.password !== currentPassword) {
        throw new Error("Current password is incorrect.");
    }

    // Update password in User table
    const { error: updateError } = await supabase
        .from('User')
        .update({
            password: newPassword,
            updatedAt: new Date().toISOString()
        })
        .eq('id', user.id);

    if (updateError) {
        throw new Error(updateError.message);
    }

    // Update last_password_change in security settings
    await supabase
        .from('user_security_settings')
        .upsert({
            user_id: user.id,
            last_password_change: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

    revalidatePath("/settings");
    return { success: true };
}

// ── Email Settings ──────────────────────────────────────────────────────────
export interface EmailSettings {
    notify_comments: boolean;
    notify_replies: boolean;
    notify_likes: boolean;
    notify_mentions: boolean;
    notify_connection_requests: boolean;
    notify_connection_accepted: boolean;
    notify_announcements: boolean;
    notify_prompts: boolean;
    notify_ai_tools: boolean;
    notify_security_alerts: boolean;
    notify_new_login: boolean;
    digest_frequency: "daily" | "weekly" | "never";
}

const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
    notify_comments: true,
    notify_replies: true,
    notify_likes: true,
    notify_mentions: true,
    notify_connection_requests: true,
    notify_connection_accepted: true,
    notify_announcements: true,
    notify_prompts: true,
    notify_ai_tools: true,
    notify_security_alerts: true,
    notify_new_login: true,
    digest_frequency: "weekly",
};

export async function getEmailSettings(): Promise<EmailSettings> {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (!user) return DEFAULT_EMAIL_SETTINGS;

    const { data, error } = await supabase
        .from('user_email_settings')
        .select('*')
        .eq('user_id', user.id)
        .single();

    if (error || !data) {
        return DEFAULT_EMAIL_SETTINGS;
    }

    return {
        notify_comments: data.notify_comments ?? true,
        notify_replies: data.notify_replies ?? true,
        notify_likes: data.notify_likes ?? true,
        notify_mentions: data.notify_mentions ?? true,
        notify_connection_requests: data.notify_connection_requests ?? true,
        notify_connection_accepted: data.notify_connection_accepted ?? true,
        notify_announcements: data.notify_announcements ?? true,
        notify_prompts: data.notify_prompts ?? true,
        notify_ai_tools: data.notify_ai_tools ?? true,
        notify_security_alerts: data.notify_security_alerts ?? true,
        notify_new_login: data.notify_new_login ?? true,
        digest_frequency: data.digest_frequency || "weekly",
    };
}

export async function updateEmailSettings(settings: Partial<EmailSettings>) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uErr } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uErr || !user) throw new Error("User not found");

    const payload = {
        user_id: user.id,
        ...settings,
        updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from('user_email_settings')
        .upsert(payload, { onConflict: 'user_id' })
        .select()
        .single();

    if (error) {
        console.error("[updateEmailSettings] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/settings");
    return data;
}
