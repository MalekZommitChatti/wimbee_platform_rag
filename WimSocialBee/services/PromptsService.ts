import { getPrompts, createPrompt, deletePrompt, getPromptsByHashtag as getPromptsByHashtagAction } from "@/actions/prompt";

export interface Prompt {
    id: string;
    authorId: string;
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
            authorId: p.authorId,
            title: p.title,
            content: p.content,
            category: p.category,
            tags: p.tags.split(",").filter((t: string) => t.length > 0),
        }));
    }

    async createPrompt(promptData: Omit<Prompt, "id" | "authorId">): Promise<Prompt> {
        const prompt = await createPrompt({
            ...promptData,
            tags: promptData.tags.join(","),
        });

        return {
            id: prompt.id,
            authorId: prompt.authorId,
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

    async getPromptsByHashtag(hashtag: string): Promise<Prompt[]> {
        const prompts = await getPromptsByHashtagAction(hashtag);
        return prompts.map((p: any) => ({
            id: p.id,
            authorId: p.authorId,
            title: p.title,
            content: p.content,
            category: p.category,
            tags: p.tags.split(",").filter((t: string) => t.length > 0),
        }));
    }
}

export const promptsService = new PromptsService();
