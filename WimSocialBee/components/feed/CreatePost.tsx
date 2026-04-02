"use client";

import { useState, useRef } from "react";
import { Image as ImageIcon, Link as LinkIcon, Smile, Send, Sparkles, X, Loader2 } from "lucide-react";
import { aiService } from "@/services/AIService";
import { useAuth } from "@/contexts/AuthContext";
import { uploadPostImage } from "@/actions/upload";

const EMOJIS = ["😀", "😂", "😍", "🔥", "🚀", "👍", "🎉", "❤️", "🤔", "👀"];

export function CreatePost({ onPostCreated }: { onPostCreated: (content: string, image?: string) => void }) {
    const { currentUser } = useAuth();
    const [content, setContent] = useState("");
    const [showLinkInput, setShowLinkInput] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [linkUrl, setLinkUrl] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);
    const [isPosting, setIsPosting] = useState(false);
    
    // Image Upload States
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handlePost = async () => {
        if (!content.trim() && !selectedFile) return;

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
                    // Optionally notify the user, but we'll proceed if there's content
                }
            }

            // 2. Create the post
            onPostCreated(content, imageUrl);
            
            // 3. Reset states
            setContent("");
            setLinkUrl("");
            setSelectedFile(null);
            setImagePreview(null);
            setShowLinkInput(false);
            setShowEmojiPicker(false);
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

    const removeImage = () => {
        setSelectedFile(null);
        setImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const addEmoji = (emoji: string) => {
        setContent(prev => prev + emoji);
        setShowEmojiPicker(false);
    };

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
                    <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="w-full resize-none rounded-xl bg-secondary/30 p-3 text-foreground placeholder-muted-foreground outline-none transition-all focus:bg-secondary/50 focus:ring-2 focus:ring-primary/20"
                        placeholder={`What's on your mind, ${currentUser?.name?.split(' ')[0] || 'User'}?`}
                        rows={3}
                    />

                    {imagePreview && (
                        <div className="relative mt-3 group">
                            <div className="aspect-video w-full overflow-hidden rounded-xl border border-border">
                                <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                            </div>
                            <button
                                onClick={removeImage}
                                className="absolute right-2 top-2 rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm transition-all hover:bg-black/70"
                            >
                                <X className="h-4 w-4" />
                            </button>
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

                    {showEmojiPicker && (
                        <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-border bg-secondary/20 p-2 animate-in fade-in zoom-in-95">
                            {EMOJIS.map(emoji => (
                                <button
                                    key={emoji}
                                    onClick={() => addEmoji(emoji)}
                                    className="rounded-lg p-2 text-xl hover:bg-secondary transition-colors"
                                >
                                    {emoji}
                                </button>
                            ))}
                            <button
                                onClick={() => setShowEmojiPicker(false)}
                                className="ml-auto rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                            >
                                <X className="h-4 w-4" />
                            </button>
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
                                            const optimized = await aiService.optimizePost(content);
                                            setContent(optimized);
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
                                disabled={(!content.trim() && !selectedFile) || isPosting}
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
