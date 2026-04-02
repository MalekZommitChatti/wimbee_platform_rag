import { userService } from "./UserService";
import { toolsService } from "./ToolsService";
import { SearchResult } from "@/types/types";

class SearchService {
    async search(query: string): Promise<SearchResult[]> {
        if (!query || query.trim().length === 0) {
            return [];
        }

        const normalizedQuery = query.toLowerCase().trim();
        const results: SearchResult[] = [];

        // Search Users
        const users = await userService.getAllUsers();
        const matchingUsers = users.filter(user =>
            user.name.toLowerCase().includes(normalizedQuery) ||
            user.email.toLowerCase().includes(normalizedQuery) ||
            user.jobTitle.toLowerCase().includes(normalizedQuery)
        );

        matchingUsers.forEach(user => {
            results.push({
                id: user.id,
                type: 'user',
                title: user.name,
                subtitle: user.jobTitle,
                image: user.avatar,
                href: `/profile`, // Redirect to main profile for now
            });
        });

        // Search Tools
        const tools = await toolsService.getAllTools();
        const matchingTools = tools.filter(tool =>
            tool.name.toLowerCase().includes(normalizedQuery) ||
            tool.description.toLowerCase().includes(normalizedQuery)
        );

        matchingTools.forEach(tool => {
            results.push({
                id: tool.id,
                type: 'tool',
                title: tool.name,
                subtitle: 'AI Tool',
                icon: tool.icon,
                href: tool.href,
            });
        });

        return results;
    }
}

export const searchService = new SearchService();
