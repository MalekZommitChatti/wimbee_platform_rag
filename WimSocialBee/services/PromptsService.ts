import { getPrompts, createPrompt, deletePrompt } from "@/actions/prompt";

export interface Prompt {
    id: string;
    title: string;
    content: string;
    category: string;
    tags: string[];
}

class PromptsService {
    async getAllPrompts(): Promise<Prompt[]> {
        const prompts = await getPrompts();
        return prompts.map((p: any) => ({
            id: p.id,
            title: p.title,
            content: p.content,
            category: p.category,
            tags: p.tags.split(",").filter((t: string) => t.length > 0),
        }));
    }

    async createPrompt(promptData: Omit<Prompt, "id">): Promise<Prompt> {
        const prompt = await createPrompt({
            ...promptData,
            tags: promptData.tags.join(","),
        });

        return {
            id: prompt.id,
            title: prompt.title,
            content: prompt.content,
            category: prompt.category,
            tags: prompt.tags.split(",").filter((t: string) => t.length > 0),
        };
    }

    async deletePrompt(id: string): Promise<boolean> {
        try {
            await deletePrompt(id);
            return true;
        } catch (error) {
            console.error("Failed to delete prompt:", error);
            return false;
        }
    }
}

export const promptsService = new PromptsService();
