"use client";

import { useEffect, useState } from "react";
import {
    BarChart3,
    Users,
    MessageSquare,
    Sparkles,
    Wrench,
    TrendingUp,
    PieChart as PieChartIcon,
    Layers,
    Activity,
} from "lucide-react";
import {
    ChartCard,
    BarChart,
    DonutChart,
    MetricCard,
} from "@/components/ui/charts";
import { userService } from "@/services/UserService";
import { postService } from "@/services/PostService";
import { promptsService } from "@/services/PromptsService";
import { toolsService } from "@/services/ToolsService";

const CATEGORY_HEX: Record<string, string> = {
    "Top Management": "#8b5cf6",
    Operation: "#3b82f6",
    HR: "#10b981",
    Sales: "#f59e0b",
    Finance: "#ec4899",
    Public: "#06b6d4",
};

export default function ReportsPage() {
    const [isLoading, setIsLoading] = useState(true);
    const [stats, setStats] = useState<{
        userCount: number;
        postCount: number;
        commentCount: number;
        likeCount: number;
        promptCount: number;
        toolCount: number;
        userCategories: { category: string; count: number }[];
        promptCategories: { category: string; count: number }[];
        toolTypes: { type: string; count: number }[];
    }>({
        userCount: 0,
        postCount: 0,
        commentCount: 0,
        likeCount: 0,
        promptCount: 0,
        toolCount: 0,
        userCategories: [],
        promptCategories: [],
        toolTypes: [],
    });

    useEffect(() => {
        async function loadAnalytics() {
            setIsLoading(true);
            try {
                const [users, postsData, prompts, tools] = await Promise.all([
                    userService.getAllUsers().catch(() => []),
                    postService.getPostsPage(0, 50).catch(() => ({ posts: [], hasMore: false })),
                    promptsService.getAllPrompts().catch(() => []),
                    toolsService.getAllTools().catch(() => []),
                ]);

                // Compute user categories
                const userCatMap: Record<string, number> = {};
                users.forEach((u: any) => {
                    const cat = u.category || "Public";
                    userCatMap[cat] = (userCatMap[cat] || 0) + 1;
                });
                const userCategories = Object.entries(userCatMap)
                    .map(([category, count]) => ({ category, count }))
                    .sort((a, b) => b.count - a.count);

                // Compute prompt categories
                const promptCatMap: Record<string, number> = {};
                prompts.forEach((p: any) => {
                    const cat = p.category || "General";
                    promptCatMap[cat] = (promptCatMap[cat] || 0) + 1;
                });
                const promptCategories = Object.entries(promptCatMap)
                    .map(([category, count]) => ({ category, count }))
                    .sort((a, b) => b.count - a.count);

                // Compute tool types
                const toolTypeMap: Record<string, number> = {};
                tools.forEach((t: any) => {
                    const type = t.type === "desktop" ? "Desktop Tool" : t.type === "both" ? "Web & Desktop" : "Web Application";
                    toolTypeMap[type] = (toolTypeMap[type] || 0) + 1;
                });
                const toolTypes = Object.entries(toolTypeMap)
                    .map(([type, count]) => ({ type, count }))
                    .sort((a, b) => b.count - a.count);

                // Compute engagements
                const totalLikes = postsData.posts.reduce((sum: number, p: any) => sum + (p.likes || 0), 0);
                const totalComments = postsData.posts.reduce((sum: number, p: any) => sum + (p.comments || 0), 0);

                setStats({
                    userCount: users.length,
                    postCount: postsData.posts.length,
                    commentCount: totalComments,
                    likeCount: totalLikes,
                    promptCount: prompts.length,
                    toolCount: tools.length,
                    userCategories,
                    promptCategories,
                    toolTypes,
                });
            } catch (err) {
                console.error("Failed to load analytics:", err);
            } finally {
                setIsLoading(false);
            }
        }

        loadAnalytics();
    }, []);

    const userDonutItems = stats.userCategories.map((c) => ({
        id: c.category,
        label: c.category,
        value: c.count,
        color: CATEGORY_HEX[c.category] || "#64748b",
    }));

    const engagementBars = [
        { id: "posts", label: "Posts Created", value: stats.postCount, color: "bg-primary" },
        { id: "comments", label: "Comments Written", value: stats.commentCount, color: "bg-blue-500" },
        { id: "likes", label: "Reactions & Likes", value: stats.likeCount, color: "bg-rose-500" },
    ];

    const promptBars = stats.promptCategories.map((c) => ({
        id: c.category,
        label: c.category,
        value: c.count,
        color: "bg-violet-500",
    }));

    const toolBars = stats.toolTypes.map((t) => ({
        id: t.type,
        label: t.type,
        value: t.count,
        color: "bg-emerald-500",
    }));

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                    <BarChart3 className="h-7 w-7 text-primary" />
                    Reports & Analytics
                </h1>
                <p className="mt-1.5 text-sm text-muted-foreground">
                    Comprehensive overview of community engagement, tool adoption, and prompt analytics.
                </p>
            </div>

            {/* Top Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard
                    title="Active Members"
                    value={stats.userCount}
                    sublabel="Total registered colleagues"
                    icon={Users}
                    iconColor="text-primary bg-primary/10"
                />
                <MetricCard
                    title="Community Posts"
                    value={stats.postCount}
                    sublabel="Active social updates"
                    icon={MessageSquare}
                    iconColor="text-blue-500 bg-blue-500/10"
                />
                <MetricCard
                    title="Useful Prompts"
                    value={stats.promptCount}
                    sublabel="AI prompt library items"
                    icon={Sparkles}
                    iconColor="text-violet-500 bg-violet-500/10"
                />
                <MetricCard
                    title="Integrated AI Tools"
                    value={stats.toolCount}
                    sublabel="Platform tools & assistants"
                    icon={Wrench}
                    iconColor="text-emerald-500 bg-emerald-500/10"
                />
            </div>

            {/* Main Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* User Demographics by Category */}
                <ChartCard
                    title="Member Roles & Categories"
                    subtitle="Distribution of team members across enterprise departments"
                    icon={Users}
                    iconColor="text-primary bg-primary/10"
                    isLoading={isLoading}
                    isEmpty={stats.userCategories.length === 0}
                >
                    <DonutChart
                        items={userDonutItems}
                        centerLabel={String(stats.userCount)}
                        centerSublabel="Total Users"
                    />
                </ChartCard>

                {/* Engagement Overview */}
                <ChartCard
                    title="Community Interactions"
                    subtitle="Total volume of posts, comments, and member reactions"
                    icon={Activity}
                    iconColor="text-rose-500 bg-rose-500/10"
                    isLoading={isLoading}
                    isEmpty={engagementBars.every((b) => b.value === 0)}
                >
                    <BarChart
                        items={engagementBars}
                        formatValue={(v) => `${v}`}
                    />
                </ChartCard>

                {/* Useful Prompts Distribution */}
                <ChartCard
                    title="Useful Prompts by Category"
                    subtitle="Breakdown of curated AI prompts across functional categories"
                    icon={Sparkles}
                    iconColor="text-violet-500 bg-violet-500/10"
                    isLoading={isLoading}
                    isEmpty={promptBars.length === 0}
                >
                    <BarChart
                        items={promptBars}
                        formatValue={(v) => `${v} ${v === 1 ? "prompt" : "prompts"}`}
                    />
                </ChartCard>

                {/* AI Tools Deployment */}
                <ChartCard
                    title="AI Tools by Deployment"
                    subtitle="Platform availability across Web and Desktop applications"
                    icon={Wrench}
                    iconColor="text-emerald-500 bg-emerald-500/10"
                    isLoading={isLoading}
                    isEmpty={toolBars.length === 0}
                >
                    <BarChart
                        items={toolBars}
                        formatValue={(v) => `${v} ${v === 1 ? "tool" : "tools"}`}
                    />
                </ChartCard>
            </div>
        </div>
    );
}
