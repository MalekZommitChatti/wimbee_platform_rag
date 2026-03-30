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
        const prompt = `Please create a professional and engaging social media post based on this link: ${url}. The post should be formatted for WimSocialBee (a professional social network).`;
        return this.callAI(prompt);
    }

    async optimizePost(content: string): Promise<string> {
        const prompt = `Please optimize this social media post for better engagement and professional tone, while keeping the original meaning. Make it concise and impactful. Return ONLY the optimized text.\n\nOriginal post content: "${content}"`;
        return this.callAI(prompt);
    }
}

export const aiService = new AIService();
