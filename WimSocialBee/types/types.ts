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
    phoneNumber?: string;
    online?: boolean;
    lastActive?: string | null;
    isPrivate?: boolean;
}

export interface CategoryAccess {
    id: string;
    category: UserCategory | string;
    allowed_tools: string[];
    allowed_prompts: string[];
    allowed_subcategories: string[];
    allowed_admin_pages?: string[];
    allowed_ask_wimbee: string[];
    created_at?: string;
    updated_at?: string;
}

export type AIToolType = "web" | "desktop" | "both";

export interface AITool {
    id: string;
    name: string;
    description: string;
    icon: LucideIcon;
    color: string;
    href: string;
    webUrl?: string | null;
    type?: AIToolType;
    launchUrl?: string | null;
    downloadUrl?: string | null;
    iconName?: string;
}

export type PostType = "discussion" | "question" | "poll" | "celebration" | "idea" | "achievement";

export interface PollOption {
    id: string;
    optionText: string;
    voteCount: number;
    hasVoted: boolean;
}

export interface Post {
    id: string;
    author: {
        id?: string;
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
    gifUrl?: string;
    audience?: "public" | "connections" | "none" | "groups";
    groups?: { id: string; name: string; color: string }[];
    postType?: PostType;
    pollOptions?: PollOption[];
    pollEndsAt?: string;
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

export interface PushSubscriptionRecord {
    id: string;
    user_id: string;
    token: string;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export type RequestType = "technical" | "report" | "suggestion" | "feedback" | "security" | "other";
export type RequestPriority = "low" | "medium" | "high" | "urgent";
export type RequestStatus = "pending" | "in_progress" | "resolved" | "rejected" | "closed";

export interface UserRequest {
    id: string;
    user_id?: string | null;
    is_anonymous: boolean;
    subject: string;
    description: string;
    request_type: RequestType;
    priority: RequestPriority;
    status: RequestStatus;
    admin_response?: string | null;
    responded_by?: string | null;
    responded_at?: string | null;
    created_at: string;
    updated_at?: string;
    user?: {
        id: string;
        name: string;
        email: string;
        image?: string;
        jobTitle?: string;
        category?: string;
    } | null;
    responder?: {
        id: string;
        name: string;
        email?: string;
    } | null;
}
