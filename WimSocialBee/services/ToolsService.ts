import { AITool, AIToolType } from "@/types/types";
import {
    Bot,
    FileText,
    Mic,
    Image as ImageIcon,
    Code,
    Sparkles,
} from "lucide-react";
import {
    getTools,
    createTool,
    updateTool,
    deleteTool,
} from "@/actions/tool";

const ICON_MAP: Record<string, any> = {
    assistant: Bot,
    summarizer: Mic,
    writer: FileText,
    "image-gen": ImageIcon,
    "code-helper": Code,
    brainstorm: Sparkles,
    default: Bot,
};

const inferToolType = (tool: any): AIToolType => {
    const rawType = String(tool.type || "").toLowerCase();

    if (
        rawType === "web" ||
        rawType === "desktop" ||
        rawType === "both"
    ) {
        return rawType as AIToolType;
    }

    if (rawType === "external") {
        return "web";
    }

    const hasWebUrl = Boolean(
        String(tool.webUrl || tool.href || "").trim()
    );

    const hasLaunchUrl = Boolean(
        String(tool.launchUrl || "").trim()
    );

    const hasDownloadUrl = Boolean(
        String(tool.downloadUrl || "").trim()
    );

    if (hasWebUrl && hasLaunchUrl) {
        return "both";
    }

    if (hasLaunchUrl || hasDownloadUrl) {
        return "desktop";
    }

    return "web";
};

class ToolsService {
    async getAllTools(): Promise<AITool[]> {
        const tools = await getTools();

        return tools.map((tool: any): AITool => {
            const webUrl =
                String(tool.webUrl || tool.href || "").trim() || null;

            const launchUrl =
                String(tool.launchUrl || "").trim() || null;

            const downloadUrl =
                String(tool.downloadUrl || "").trim() || null;

            const type = inferToolType({
                ...tool,
                webUrl,
                launchUrl,
                downloadUrl,
            });

            return {
                id: tool.id,
                name: tool.name,
                description: tool.description,
                color: tool.color,

                // Keep href for backwards compatibility
                href: webUrl || launchUrl || "",

                webUrl,
                launchUrl,
                downloadUrl,

                type,

                icon: ICON_MAP[
                    tool.iconName || tool.id
                ] || ICON_MAP.default,

                iconName: tool.iconName || tool.id,
            };
        });
    }

    async getToolById(id: string): Promise<AITool | null> {
        const tools = await this.getAllTools();

        return tools.find((tool) => tool.id === id) || null;
    }

    async createTool(
        toolData: Omit<AITool, "icon"> & {
            iconName?: string;
        }
    ): Promise<AITool> {
        const tool = await createTool(toolData as any);

        return {
            ...tool,

            type: inferToolType(tool),

            webUrl: tool.webUrl || null,
            launchUrl: tool.launchUrl || null,
            downloadUrl: tool.downloadUrl || null,

            icon:
                ICON_MAP[
                    tool.iconName || tool.id
                ] || ICON_MAP.default,
        };
    }

    async updateTool(
        id: string,
        updates: Partial<
            Omit<AITool, "icon"> & {
                iconName?: string;
            }
        >
    ): Promise<AITool | null> {
        const tool = await updateTool(id, updates as any);

        if (!tool) {
            return null;
        }

        return {
            ...tool,

            type: inferToolType(tool),

            webUrl: tool.webUrl || null,
            launchUrl: tool.launchUrl || null,
            downloadUrl: tool.downloadUrl || null,

            icon:
                ICON_MAP[
                    tool.iconName || tool.id
                ] || ICON_MAP.default,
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