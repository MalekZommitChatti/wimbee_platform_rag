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

export async function createTool(data: {
    id?: string;
    name: string;
    description: string;
    color: string;
    href: string;
    iconName: string;
}) {
    try {
        const { data: tool, error } = await supabase
            .from('AITool')
            .insert({
                id: data.id || crypto.randomUUID(),
                ...data,
                updatedAt: new Date().toISOString()
            })
            .select()
            .single();
            
        if (error) {
            console.error("[CREATE_TOOL_ERROR]", error);
            throw new Error(error.message);
        }
        
        // Notify all users about the new AI tool
        await notifyAllUsers("tool", `A new AI tool was added: ${data.name}`);

        revalidatePath("/ai-tools");
        return tool;
    } catch (err: any) {
        throw new Error(err.message || "Failed to create tool");
    }
}

export async function updateTool(id: string, data: Partial<{
    name: string;
    description: string;
    color: string;
    href: string;
    iconName: string;
}>) {
    const { data: tool, error } = await supabase
        .from('AITool')
        .update({
            ...data,
            updatedAt: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
        
    if (error) throw new Error(error.message);
    
    revalidatePath("/ai-tools");
    return tool;
}

export async function deleteTool(id: string) {
    const { error } = await supabase
        .from('AITool')
        .delete()
        .eq('id', id);
        
    if (error) throw new Error(error.message);
    
    revalidatePath("/ai-tools");
}
