import { LucideIcon } from "lucide-react";

export type UserRole = "admin" | "user";

export type UserCategory = "Top Management" | "Operation" | "HR" | "Sales" | "Finance" | "Public";

export interface User {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    category?: UserCategory | string;
    jobTitle: string;
    avatar: string;
    createdAt: string;
}

export interface CategoryAccess {
    id: string;
    category: UserCategory | string;
    allowed_tools: string[];
    allowed_prompts: string[];
    allowed_subcategories: string[];
    allowed_ask_wimbee: string[];
    created_at?: string;
    updated_at?: string;
}

export interface AITool {
    id: string;
    name: string;
    description: string;
    icon: LucideIcon;
    color: string;
    href: string;
}

export interface Post {
    id: string;
    author: {
        name: string;
        role: string;
        avatar: string;
    };
    content: string;
    timestamp: string;
    likes: number;
    hasLiked?: boolean;
    comments: number;
    image?: string;
}

export interface SearchResult {
    id: string;
    type: 'user' | 'tool';
    title: string;
    subtitle: string;
    image?: string;
    icon?: LucideIcon;
    href: string;
}
