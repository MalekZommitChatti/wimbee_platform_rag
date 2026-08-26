"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { notifyAllUsers } from "./notification";

export async function getTools() {
    const { data: tools, error } = await supabase
        .from('AITool')
        .select('*')
        .order('name', { ascending: true });

    if (error) throw new Error(error.message);
    const allTools = tools || [];

    // Filter tools based on user category restrictions
    const session = await auth();

    if (session?.user && (session.user as any).role === "user") {
        const category = (session.user as any).category || "Public";
        const { getFeaturesForCategory } = await import("@/actions/role");
        const features = await getFeaturesForCategory(category);

        // If features config exists, filter the tools based on allowed_tools list matching the tool name 
        if (features && features.allowed_tools) {
            return allTools.filter(t => features.allowed_tools.includes(t.name));
        }
    }

    return allTools;
}

const TOOL_SCHEMA_FIELDS = ['type', 'launchUrl', 'downloadUrl', 'webUrl'] as const;

function stripUnsupportedToolFields<T extends Record<string, any>>(row: T): T {
    return Object.fromEntries(
        Object.entries(row).filter(([key]) => !TOOL_SCHEMA_FIELDS.includes(key as (typeof TOOL_SCHEMA_FIELDS)[number]))
    ) as T;
}

async function insertToolWithFallback(row: Record<string, any>) {
    // Attempt the insert and surface a clear error if the DB is missing the expected columns.
    const { data, error } = await supabase
        .from('AITool')
        .insert(row)
        .select()
        .single();

    if (!error) return data;

    const message = error?.message || "";
    const missingFields = TOOL_SCHEMA_FIELDS.filter((field) => message.includes(`'${field}'`) || message.includes(`"${field}"`));

    if (missingFields.length) {
        // Fail loudly instead of silently stripping fields — migration must be applied.
        throw new Error(
            `Database missing AITool columns: ${missingFields.join(', ')}. Run the repository migration to add these columns (see tmp/migrate-desktop-tools.mjs or the project's migration runner). Original error: ${message}`
        );
    }

    // No special handling for other errors — rethrow for caller to handle.
    throw error;
}

export async function createTool(data: {
    id?: string;
    name: string;
    description: string;
    color: string;
    href: string;
    webUrl?: string | null;
    iconName?: string;
    type?: string;
    launchUrl?: string | null;
    downloadUrl?: string | null;
}) {
    try {
        const tool = await insertToolWithFallback({
            id: data.id || crypto.randomUUID(),
            name: data.name,
            description: data.description,
            color: data.color,
            href: data.href || data.webUrl || "",
            webUrl: data.webUrl || data.href || null,
            iconName: data.iconName || data.id || "default",
            type: data.type || (data.href && /^https?:\/\//.test(data.href) ? "external" : "web"),
            launchUrl: data.launchUrl || null,
            downloadUrl: data.downloadUrl || null,
            updatedAt: new Date().toISOString()
        });
         
        // Notify all users in-app about the new AI tool
        await notifyAllUsers("tool", `A new AI tool was added: ${data.name}`);

        // Send targeted emails to eligible users (non-blocking, best-effort)
        try {
            const { sendEmailsForNewTool } = await import('@/actions/notification');
            // Provide structured tool info for email filtering
            await sendEmailsForNewTool({ id: tool.id, name: data.name, description: data.description, href: data.href || data.webUrl || "" });
        } catch (err) {
            console.error('[TOOL_EMAIL_SEND_ERROR]', err);
        }

        // Send FCM push notifications to users with access (non-blocking, best-effort)
        try {
            const { sendPushForNewTool } = await import('@/actions/notification');
            await sendPushForNewTool({ name: data.name });
        } catch (err) {
            console.error('[TOOL_PUSH_SEND_ERROR]', err);
        }

        revalidatePath("/ai-tools");
        return tool;
    } catch (err: any) {
        throw new Error(err?.message || "Failed to create tool");
    }
}

export async function updateTool(id: string, data: Partial<{
    name: string;
    description: string;
    color: string;
    href: string;
    webUrl: string;
    iconName: string;
    type: string;
    launchUrl: string | null;
    downloadUrl: string | null;
}>) {
    try {
        const payload = {
            ...data,
            href: data.href ?? data.webUrl ?? null,
            webUrl: data.webUrl ?? data.href ?? null,
            updatedAt: new Date().toISOString()
        };

        const { data: tool, error } = await supabase
            .from('AITool')
            .update(payload)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        revalidatePath("/ai-tools");
        return tool;
    } catch (error: any) {
        const message = error?.message || "";
        const missingFields = TOOL_SCHEMA_FIELDS.filter((field) => message.includes(`'${field}'`) || message.includes(`"${field}"`));

        if (missingFields.length) {
            // Fail loudly and explain the remediation path instead of stripping fields silently.
            throw new Error(
                `Database missing AITool columns: ${missingFields.join(', ')}. Run the repository migration to add these columns (see tmp/migrate-desktop-tools.mjs or the project's migration runner). Original error: ${message}`
            );
        }

        throw new Error(message || "Failed to update tool");
    }
}

export async function deleteTool(id: string) {
    const { error } = await supabase
        .from('AITool')
        .delete()
        .eq('id', id);
        
    if (error) throw new Error(error.message);
    
    revalidatePath("/ai-tools");
}
