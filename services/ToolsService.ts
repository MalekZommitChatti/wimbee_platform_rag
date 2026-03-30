import { AITool } from "@/types/types";
import { Bot, FileText, Mic, Image as ImageIcon, Code, Sparkles } from "lucide-react";
import { getTools, createTool, updateTool, deleteTool } from "@/actions/tool";

// Icon mapping
const ICON_MAP: Record<string, any> = {
    "assistant": Bot,
    "summarizer": Mic,
    "writer": FileText,
    "image-gen": ImageIcon,
    "code-helper": Code,
    "brainstorm": Sparkles,
    "default": Bot,
};

class ToolsService {
    async getAllTools(): Promise<AITool[]> {
        const tools = await getTools();

        return tools.map((tool: any) => ({
            id: tool.id,
            name: tool.name,
            description: tool.description,
            color: tool.color,
            href: tool.href,
            icon: ICON_MAP[tool.iconName] || ICON_MAP["default"],
        }));
    }

    async getToolById(id: string): Promise<AITool | null> {
        const tools = await this.getAllTools();
        return tools.find(tool => tool.id === id) || null;
    }

    async createTool(toolData: Omit<AITool, "icon"> & { iconName: string }): Promise<AITool> {
        const tool = await createTool(toolData);
        return {
            ...tool,
            icon: ICON_MAP[tool.iconName] || ICON_MAP["default"],
        };
    }

    async updateTool(id: string, updates: Partial<Omit<AITool, "icon"> & { iconName: string }>): Promise<AITool | null> {
        const tool = await updateTool(id, updates);
        return {
            ...tool,
            icon: ICON_MAP[tool.iconName] || ICON_MAP["default"],
        };
    }

    async deleteTool(id: string): Promise<boolean> {
        try {
            await deleteTool(id);
            return true;
        } catch (error) {
            console.error("Failed to delete tool:", error);
            return false;
        }
    }
}

export const toolsService = new ToolsService();
