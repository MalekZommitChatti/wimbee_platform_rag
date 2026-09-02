import { useState, useRef, useEffect } from "react";
import { Image as ImageIcon, Link as LinkIcon, Smile, Send, Sparkles, X, Loader2, Users, Globe, Lock, Check, Plus, Trash2, Calendar, MessageSquare, HelpCircle, BarChart3, PartyPopper, Lightbulb, Trophy } from "lucide-react";
import { aiService } from "@/services/AIService";
import { useAuth } from "@/contexts/AuthContext";
import { uploadPostImage } from "@/actions/upload";
import { getUserGroups } from "@/actions/group";
import type { PostType } from "@/types/types";

import {
    MentionInput,
    serializeMentions,
    type Mention,
} from "@/components/mentions/MentionInput";

import { GifPicker } from "@/components/ui/GifPicker";
import { EmojiPicker } from "@/components/ui/EmojiPicker";

const POST_TYPES: { value: PostType; label: string; icon: any; color: string }[] = [
    { value: "discussion", label: "Discussion", icon: MessageSquare, color: "text-blue-500" },
    { value: "question", label: "Question", icon: HelpCircle, color: "text-purple-500" },
    { value: "poll", label: "Poll", icon: BarChart3, color: "text-indigo-500" },
    { value: "celebration", label: "Celebration", icon: PartyPopper, color: "text-amber-500" },
    { value: "idea", label: "Idea", icon: Lightbulb, color: "text-cyan-500" },
    { value: "achievement", label: "Achievement", icon: Trophy, color: "text-green-500" },
];

export function CreatePost({ 
    onPostCreated 
}: { 
    onPostCreated: (content: string, image?: string, gifUrl?: string, audience?: "public" | "connections" | "none" | "groups", groupIds?: string[], postType?: PostType, pollOptions?: string[], pollEndsAt?: string) => Promise<void> | void 
}) {
    const { currentUser } = useAuth();
    const [content, setContent] = useState("");
    const [showLinkInput, setShowLinkInput] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [linkUrl, setLinkUrl] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);
    const [isPosting, setIsPosting] = useState(false);

    // Post Type
    const [postType, setPostType] = useState<PostType>("discussion");

    // Poll States
    const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
    const [pollEndsAt, setPollEndsAt] = useState("");

    // Group Audience States
    const [audience, setAudience] = useState<"public" | "connections" | "none" | "groups">("public");
    const [availableGroups, setAvailableGroups] = useState<{ id: string; name: string; color: string }[]>([]);
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
    const [showGroupSelector, setShowGroupSelector] = useState(false);

    // Image Upload States
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // GIF States
    const [gifUrl, setGifUrl] = useState<string | null>(null);
    const [gifPreview, setGifPreview] = useState<string | null>(null);
    const [showGifPicker, setShowGifPicker] = useState(false);

    // Track detected mentions
    const [mentions, setMentions] = useState<Mention[]>([]);

    useEffect(() => {
        const fetchGroups = async () => {
            try {
                const groups = await getUserGroups();
                setAvailableGroups(groups);
            } catch (e) {
                console.error("Failed to load user groups:", e);
            }
        };
        fetchGroups();
    }, []);

    const toggleGroupSelection = (groupId: string) => {
        setSelectedGroupIds(prev => 
            prev.includes(groupId) 
                ? prev.filter(id => id !== groupId) 
                : [...prev, groupId]
        );
    };

    const handlePost = async () => {
        const isPoll = postType === "poll";
        const validPollOptions = pollOptions.map(o => o.trim()).filter(Boolean);

        if (!content.trim() && !selectedFile && !gifUrl && !isPoll) return;
        if (isPoll && validPollOptions.length < 2) return;

        setIsPosting(true);
        let imageUrl = undefined;

        try {
            // 1. Upload image if selected
            if (selectedFile) {
                const formData = new FormData();
                formData.append("file", selectedFile);
                const uploadResult = await uploadPostImage(formData);
                if (uploadResult.success) {
                    imageUrl = uploadResult.url;
                } else {
                    console.error("Image upload failed:", uploadResult.error);
                }
            }

            // 2. Create the post
            const contentToSave = serializeMentions(
                content,
                mentions
            );

            await onPostCreated(
                contentToSave, 
                imageUrl, 
                gifUrl || undefined,
                audience,
                audience === "groups" ? selectedGroupIds : [],
                postType,
                isPoll ? validPollOptions : [],
                isPoll && pollEndsAt ? new Date(pollEndsAt).toISOString() : undefined
            );

            // 3. Reset states
            setContent("");
            setMentions([]);
            setLinkUrl("");
            setSelectedFile(null);
            setImagePreview(null);
            setShowLinkInput(false);
            setShowEmojiPicker(false);
            setGifUrl(null);
            setGifPreview(null);
            setShowGifPicker(false);
            setAudience("public");
            setSelectedGroupIds([]);
            setShowGroupSelector(false);
            setPostType("discussion");
            setPollOptions(["", ""]);
            setPollEndsAt("");
        } catch (error) {
            console.error("Failed to create post:", error);
        } finally {
            setIsPosting(false);
        }
    };

    const handleGenerateFromLink = async () => {
        if (!linkUrl.trim()) return;

        setIsGenerating(true);
        try {
            const generatedContent = await aiService.generatePostFromLink(linkUrl);
            setContent(generatedContent);
            setShowLinkInput(false);
        } catch (error) {
            console.error("Failed to generate post:", error);
        } finally {
            setIsGenerating(false);
        }
    };

    const handleMediaClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const removeGif = () => {
        setGifUrl(null);
        setGifPreview(null);
        setShowGifPicker(false);
    };

    const removeImage = () => {
        setSelectedFile(null);
        setImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const addEmoji = (emoji: string) => {
        setContent(prev => prev + emoji);
        setShowEmojiPicker(false);
    };

    // Poll helpers
    const addPollOption = () => {
        if (pollOptions.length < 10) {
            setPollOptions([...pollOptions, ""]);
        }
    };

    const removePollOption = (index: number) => {
        if (pollOptions.length > 2) {
            setPollOptions(pollOptions.filter((_, i) => i !== index));
        }
    };

    const updatePollOption = (index: number, value: string) => {
        setPollOptions(pollOptions.map((opt, i) => (i === index ? value : opt)));
    };

    const isPoll = postType === "poll";
    const validPollOptions = pollOptions.map(o => o.trim()).filter(Boolean);
    const canPost = isPoll
        ? (content.trim() || true) && validPollOptions.length >= 2
        : (content.trim() || selectedFile || gifUrl);

    return (
        <div className="mb-6 rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-sm">
            <div className="flex gap-2 sm:gap-4">
                <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                    <img
                        src={currentUser?.avatar || "https://api.dicebear.com/7.x/avataaars/svg?seed=User"}
                        alt={currentUser?.name || "User"}
                        className="h-full w-full object-cover"
                    />
                </div>
                <div className="flex-1">
                    {/* Post Type Selector */}
                    <div className="flex items-center gap-1 mb-2 flex-wrap">
                        {POST_TYPES.map((pt) => {
                            const Icon = pt.icon;
                            const isActive = postType === pt.value;
                            return (
                                <button
                                    key={pt.value}
                                    type="button"
                                    onClick={() => setPostType(pt.value)}
                                    className={`
                                        inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-all
                                        ${isActive
                                            ? `bg-secondary border border-primary/30 ${pt.color} shadow-sm`
                                            : "text-muted-foreground hover:bg-secondary/80 border border-transparent hover:border-border"
                                        }
                                    `}
                                    title={pt.label}
                                >
                                    <Icon className="h-3 w-3" />
                                    <span className="hidden sm:inline">{pt.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Audience Selector */}
                    <div className="relative mb-2 inline-block">
                        <button
                            type="button"
                            onClick={() => setShowGroupSelector(!showGroupSelector)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/80 hover:bg-secondary text-xs font-semibold text-foreground border border-border transition-colors"
                        >
                            {audience === "public" ? (
                                <>
                                    <Globe className="h-3 w-3 text-muted-foreground" />
                                    <span>Public</span>
                                </>
                            ) : audience === "none" ? (
                                <>
                                    <Lock className="h-3 w-3 text-muted-foreground" />
                                    <span>Only Me</span>
                                </>
                            ) : (
                                <>
                                    <Users className="h-3 w-3 text-primary" />
                                    <span>
                                        {selectedGroupIds.length > 0
                                            ? `${selectedGroupIds.length} ${selectedGroupIds.length === 1 ? 'Group' : 'Groups'}`
                                            : "Select Groups"}
                                    </span>
                                </>
                            )}
                        </button>

                        {/* Audience Dropdown Modal / Popover */}
                        {showGroupSelector && (
                            <div className="absolute left-0 top-full mt-1 z-30 w-64 p-3 rounded-2xl bg-card border border-border shadow-xl animate-in fade-in zoom-in-95 space-y-2.5">
                                <p className="text-xs font-bold text-foreground">Who can see this post?</p>
                                
                                <button
                                    type="button"
                                    onClick={() => { setAudience("public"); setSelectedGroupIds([]); setShowGroupSelector(false); }}
                                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors ${
                                        audience === "public" ? "bg-primary/10 text-primary font-semibold" : "hover:bg-secondary text-foreground"
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <Globe className="h-3.5 w-3.5" />
                                        <span>Public (All colleagues)</span>
                                    </div>
                                    {audience === "public" && <Check className="h-3.5 w-3.5" />}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => { setAudience("none"); setSelectedGroupIds([]); setShowGroupSelector(false); }}
                                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors ${
                                        audience === "none" ? "bg-primary/10 text-primary font-semibold" : "hover:bg-secondary text-foreground"
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <Lock className="h-3.5 w-3.5" />
                                        <span>Only Me (Private)</span>
                                    </div>
                                    {audience === "none" && <Check className="h-3.5 w-3.5" />}
                                </button>

                                <div className="border-t border-border pt-2 space-y-1.5">
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                        Target Specific Groups
                                    </p>
                                    {availableGroups.length === 0 ? (
                                        <p className="text-xs text-muted-foreground py-1">
                                            You are not a member of any groups yet.
                                        </p>
                                    ) : (
                                        availableGroups.map((g) => {
                                            const isSelected = selectedGroupIds.includes(g.id);
                                            return (
                                                <button
                                                    key={g.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setAudience("groups");
                                                        toggleGroupSelection(g.id);
                                                    }}
                                                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors ${
                                                        isSelected && audience === "groups" ? "bg-primary/10 text-primary font-semibold" : "hover:bg-secondary text-foreground"
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 truncate">
                                                        <span
                                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                                            style={{ backgroundColor: g.color || '#3b82f6' }}
                                                        />
                                                        <span className="truncate">{g.name}</span>
                                                    </div>
                                                    {isSelected && audience === "groups" && <Check className="h-3.5 w-3.5 shrink-0" />}
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <MentionInput
                        multiline
                        rows={3}
                        value={content}
                        onChange={setContent}
                        onMentionsChange={setMentions}
                        placeholder={
                            isPoll
                                ? "Ask your poll question..."
                                : `What's on your mind, ${currentUser?.name?.split(" ")[0] || "User"}? (type @ to mention)`
                        }
                        className="w-full resize-none rounded-xl bg-secondary/30 p-3 text-foreground placeholder-muted-foreground outline-none transition-all focus:bg-secondary/50 focus:ring-2 focus:ring-primary/20"
                    />

                    {/* Poll Options Builder */}
                    {isPoll && (
                        <div className="mt-3 space-y-2 animate-in fade-in slide-in-from-top-2">
                            <p className="text-xs font-semibold text-muted-foreground">Poll Options</p>
                            {pollOptions.map((opt, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                    <div className="flex items-center justify-center h-5 w-5 rounded-full border border-border bg-secondary/50 text-[10px] font-bold text-muted-foreground shrink-0">
                                        {idx + 1}
                                    </div>
                                    <input
                                        type="text"
                                        value={opt}
                                        onChange={(e) => updatePollOption(idx, e.target.value)}
                                        placeholder={`Option ${idx + 1}`}
                                        className="flex-1 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                                    />
                                    {pollOptions.length > 2 && (
                                        <button
                                            type="button"
                                            onClick={() => removePollOption(idx)}
                                            className="rounded-lg p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                            title="Remove option"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            ))}
                            {pollOptions.length < 10 && (
                                <button
                                    type="button"
                                    onClick={addPollOption}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors px-1 py-0.5"
                                >
                                    <Plus className="h-3 w-3" />
                                    Add option
                                </button>
                            )}

                            {/* Poll End Date */}
                            <div className="flex items-center gap-2 mt-1">
                                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                                <input
                                    type="datetime-local"
                                    value={pollEndsAt}
                                    onChange={(e) => setPollEndsAt(e.target.value)}
                                    className="rounded-lg border border-border bg-secondary/30 px-2 py-1.5 text-xs text-foreground focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                                    min={new Date().toISOString().slice(0, 16)}
                                />
                                <span className="text-[11px] text-muted-foreground">(optional end date)</span>
                                {pollEndsAt && (
                                    <button
                                        type="button"
                                        onClick={() => setPollEndsAt("")}
                                        className="text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                )}
                            </div>

                            {/* Validation hint */}
                            {validPollOptions.length < 2 && (
                                <p className="text-[11px] text-amber-500 flex items-center gap-1">
                                    ⚠ At least 2 options required
                                </p>
                            )}
                        </div>
                    )}

                    {(imagePreview || gifPreview) && (
                        <div className="relative mt-3 group">
                            {imagePreview && (
                                <div className="aspect-video w-full overflow-hidden rounded-xl border border-border">
                                    <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                                </div>
                            )}

                            {gifPreview && (
                                <div className={`mt-3 ${imagePreview ? "" : ""}`}>
                                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-border">
                                        <img src={gifPreview} alt="GIF Preview" className="h-full w-full object-cover" />
                                    </div>
                                </div>
                            )}

                            <div className="absolute right-2 top-2 flex gap-2">
                                {imagePreview && (
                                    <button
                                        onClick={removeImage}
                                        className="rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm transition-all hover:bg-black/70"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                                {gifPreview && (
                                    <button
                                        onClick={removeGif}
                                        className="rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm transition-all hover:bg-black/70"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {showLinkInput && (
                        <div className="mt-3 flex gap-2 animate-in fade-in slide-in-from-top-2">
                            <input
                                type="url"
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                placeholder="Paste a link to generate a post..."
                                className="flex-1 rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                            />
                            <button
                                onClick={handleGenerateFromLink}
                                disabled={isGenerating || !linkUrl.trim()}
                                className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent/90 disabled:opacity-50"
                            >
                                {isGenerating ? (
                                    <Sparkles className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Sparkles className="h-4 w-4" />
                                )}
                                Generate
                            </button>
                        </div>
                    )}

                    {showGifPicker && (
                                            <div className="mt-3 animate-in fade-in slide-in-from-top-2">
                                                <GifPicker
                                                    onSelect={(url) => {
                                                        setGifUrl(url);
                                                        setGifPreview(url);
                                                        setShowGifPicker(false);
                                                    }}
                                                    onClose={() => setShowGifPicker(false)}
                                                />
                                            </div>
                                        )}

                    {showEmojiPicker && (
                                            <div className="mt-2 animate-in fade-in zoom-in-95">
                                                <EmojiPicker
                                                    onSelect={(emoji) => {
                                                        addEmoji(emoji);
                                                    }}
                                                    onClose={() => setShowEmojiPicker(false)}
                                                />
                                            </div>
                                        )}

                    <div className="mt-3 flex items-center justify-between">
                        <div className="flex gap-2">
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={handleFileChange}
                            />
                            <button
                                onClick={handleMediaClick}
                                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${imagePreview ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary hover:text-primary"}`}
                            >
                                <ImageIcon className="h-4 w-4" />
                                <span className="hidden sm:inline">Media</span>
                            </button>
                            <button
                                onClick={() => setShowLinkInput(!showLinkInput)}
                                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${showLinkInput ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary hover:text-primary"}`}
                            >
                                <LinkIcon className="h-4 w-4" />
                                <span className="hidden sm:inline">Link</span>
                            </button>
                            <button
                                                            onClick={() => setShowGifPicker(!showGifPicker)}
                                                            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${showGifPicker ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary hover:text-primary"}`}
                            >
                                <Sparkles className="h-4 w-4" />
                                <span className="hidden sm:inline">GIF</span>
                            </button>
                            <button
                                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${showEmojiPicker ? "bg-secondary text-primary" : "text-muted-foreground hover:bg-secondary hover:text-primary"}`}
                            >
                                <Smile className="h-4 w-4" />
                                <span className="hidden sm:inline">Emoji</span>
                            </button>
                        </div>
                        <div className="flex gap-2">
                            {content.trim() && (
                                <button
                                    onClick={async () => {
                                        setIsGenerating(true);
                                        try {
                                            let protectedContent = content;

                                            const mentionPlaceholders = mentions.map((mention, index) => {
                                                const placeholder = `__MENTION_${index}__`;

                                                protectedContent = protectedContent.replace(
                                                    `@${mention.name}`,
                                                    placeholder
                                                );

                                                return {
                                                    placeholder,
                                                    mention,
                                                };
                                            });

                                            const optimized = await aiService.optimizePost(protectedContent);

                                            let restoredContent = optimized;

                                            for (const { placeholder, mention } of mentionPlaceholders) {
                                                restoredContent = restoredContent.replace(
                                                    placeholder,
                                                    `@${mention.name}`
                                                );
                                            }

                                            setContent(restoredContent);

                                        } catch (error) {
                                            console.error("AI Error:", error);
                                        } finally {
                                            setIsGenerating(false);
                                        }
                                    }}
                                    disabled={isGenerating || isPosting}
                                    className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground border border-accent/20 transition-all hover:bg-accent/80 active:scale-95 disabled:opacity-50"
                                >
                                    {isGenerating ? <Sparkles className="h-4 w-4 animate-spin text-purple-400" /> : <Sparkles className="h-4 w-4 text-purple-400" />}
                                    <span className="hidden sm:inline">AI Optimize</span>
                                </button>
                            )}
                            <button
                                onClick={handlePost}
                                disabled={!canPost || isPosting}
                                className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 hover:shadow-primary/40 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isPosting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span className="hidden sm:inline">Posting...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="h-4 w-4" />
                                        <span className="hidden sm:inline">Post</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
