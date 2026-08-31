import { 
    HelpCircle, 
    PartyPopper, 
    Lightbulb, 
    Trophy, 
    BarChart3, 
    Megaphone,
    MessageSquare,
    LucideIcon 
} from "lucide-react";
import type { PostType } from "@/types/types";

export interface PostTypeVisualConfig {
    label: string;
    icon: LucideIcon;
    headerBg: string;
    headerBorder: string;
    headerText: string;
    cardBorder: string;
    accentGlow?: string;
    contentClass?: string;
}

export const POST_TYPE_CONFIG: Record<string, PostTypeVisualConfig> = {
    achievement: {
        label: "Achievement",
        icon: Trophy,
        headerBg: "bg-amber-500/10 dark:bg-amber-500/15",
        headerBorder: "border-amber-500/20 dark:border-amber-500/30",
        headerText: "text-amber-700 dark:text-amber-300",
        cardBorder: "border-amber-500/20 hover:border-amber-500/40 dark:border-amber-500/25 dark:hover:border-amber-500/45",
        contentClass: "text-foreground",
    },
    idea: {
        label: "Idea",
        icon: Lightbulb,
        headerBg: "bg-cyan-500/10 dark:bg-cyan-500/15",
        headerBorder: "border-cyan-500/20 dark:border-cyan-500/30",
        headerText: "text-cyan-700 dark:text-cyan-300",
        cardBorder: "border-cyan-500/20 hover:border-cyan-500/40 dark:border-cyan-500/25 dark:hover:border-cyan-500/45",
        contentClass: "text-foreground",
    },
    celebration: {
        label: "Celebration",
        icon: PartyPopper,
        headerBg: "bg-rose-500/10 dark:bg-rose-500/15",
        headerBorder: "border-rose-500/20 dark:border-rose-500/30",
        headerText: "text-rose-700 dark:text-rose-300",
        cardBorder: "border-rose-500/20 hover:border-rose-500/40 dark:border-rose-500/25 dark:hover:border-rose-500/45",
        contentClass: "text-foreground",
    },
    poll: {
        label: "Poll",
        icon: BarChart3,
        headerBg: "bg-indigo-500/10 dark:bg-indigo-500/15",
        headerBorder: "border-indigo-500/20 dark:border-indigo-500/30",
        headerText: "text-indigo-700 dark:text-indigo-300",
        cardBorder: "border-indigo-500/20 hover:border-indigo-500/40 dark:border-indigo-500/25 dark:hover:border-indigo-500/45",
        contentClass: "font-medium text-foreground",
    },
    question: {
        label: "Question",
        icon: HelpCircle,
        headerBg: "bg-purple-500/10 dark:bg-purple-500/15",
        headerBorder: "border-purple-500/20 dark:border-purple-500/30",
        headerText: "text-purple-700 dark:text-purple-300",
        cardBorder: "border-purple-500/20 hover:border-purple-500/40 dark:border-purple-500/25 dark:hover:border-purple-500/45",
        contentClass: "font-medium text-foreground",
    },
    announcement: {
        label: "Announcement",
        icon: Megaphone,
        headerBg: "bg-blue-500/10 dark:bg-blue-500/15",
        headerBorder: "border-blue-500/20 dark:border-blue-500/30",
        headerText: "text-blue-700 dark:text-blue-300",
        cardBorder: "border-blue-500/20 hover:border-blue-500/40 dark:border-blue-500/25 dark:hover:border-blue-500/45",
        contentClass: "text-foreground",
    },
};

export function getPostTypeConfig(type?: string | null): PostTypeVisualConfig | null {
    if (!type || type === "discussion" || type === "normal") {
        return null;
    }
    return POST_TYPE_CONFIG[type.toLowerCase()] || null;
}
