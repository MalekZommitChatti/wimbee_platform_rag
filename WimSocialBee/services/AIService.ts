export class AIService {
    private async callAI(prompt: string): Promise<string> {
        const response = await fetch("/api/ai/generate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ message: prompt }),
        });

        if (!response.ok) {
            throw new Error("Failed to call AI service");
        }

        const data = await response.json();
        return data.response;
    }

    async generatePostFromLink(url: string): Promise<string> {
        const prompt = `Act as a professional social media manager. Create a high-engagement social media post based on the content of this link: ${url}. 
        
        The post MUST follow this structure:
        1. A powerful hook/headline (using emojis).
        2. 2-3 short, impactful paragraphs summarizing the key value.
        3. A clear call to action.
        4. 3-5 relevant hashtags.

        STRICT RULES:
        - Do NOT include labels like "**Headline:**", "**Post Body:**", or "Hashtags:".
        - Do NOT use markdown headers like "###" or "##".
        - The tone should be professional yet energetic.
        - Return ONLY the final post content itself.`;
        return this.callAI(prompt);
    }

    async optimizePost(content: string): Promise<string> {
        const prompt = `Act as a professional editor. Optimize the following social media post for maximum engagement, clarity, and professional impact. 
        
        IMPROVEMENTS NEEDED:
        - Enhance the hook to be more "scrol-stopping".
        - Use better spacing and bullet points if appropriate.
        - Ensure a perfect professional tone.
        - Remove any meta-labels like "Section:" or "Update:".

        Original post to optimize:
        "${content}"

        Return ONLY the final optimized text ready to be posted.`;
        return this.callAI(prompt);
    }
}

export const aiService = new AIService();
