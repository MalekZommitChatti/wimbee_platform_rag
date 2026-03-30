"use server"

import { supabase } from "@/lib/supabase";
import { revalidatePath } from "next/cache";

export async function getTools() {
    const { data: tools, error } = await supabase
        .from('AITool')
        .select('*')
        .order('name', { ascending: true });

    if (error) throw new Error(error.message);
    const allTools = tools || [];

    // Filter tools based on user category restrictions
    const { auth } = await import("@/auth");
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
    const { data: tool, error } = await supabase
        .from('AITool')
        .insert({
            ...data,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();
        
    if (error) throw new Error(error.message);
    
    revalidatePath("/ai-tools");
    return tool;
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
