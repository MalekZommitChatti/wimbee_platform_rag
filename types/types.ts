import { LucideIcon } from "lucide-react";

export type UserRole = "admin" | "user";

export interface User {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    jobTitle: string;
    avatar: string;
    createdAt: string;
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
