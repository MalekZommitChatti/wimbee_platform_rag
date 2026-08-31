"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    ThumbsUp,
    MessageCircle,
    Share2,
    MoreHorizontal,
    Link as LinkIcon,
    Mail,
    Linkedin,
    Check,
    Send,
    Users,
    Trash2,
    Edit2,
    Loader2,
    ChevronRight,
    Smile,
    Sparkles,
    X
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { postService, CommentItem } from "@/services/PostService";
import { useCommentsPagination } from "@/hooks/useCommentsPagination";
import { getPostUrl, shareToLinkedIn, shareViaEmail, shareToTeams, copyPostLink } from "@/lib/share";
import { FeedbackMessage } from "@/components/ui/Feedback";
import { HashtagText } from "@/components/hashtags/HashtagText";
import { MentionInput, serializeMentions, type Mention } from "@/components/mentions/MentionInput";
import { GifPicker } from "@/components/ui/GifPicker";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { PollWidget } from "@/components/feed/PollWidget";
import { getPostTypeConfig } from "@/components/feed/post-type-config";
import type { PostType, PollOption } from "@/types/types";

interface PostDetailViewProps {
    post: {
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
        postType?: PostType;
        pollOptions?: PollOption[];
        pollEndsAt?: string;
    };
    initialComments: CommentItem[];
    initialHasMore: boolean;
}

export function PostDetailView({ post, initialComments, initialHasMore }: PostDetailViewProps) {
    const router = useRouter();
    const { currentUser } = useAuth();
    const profileHref = post.author.id ? (currentUser?.id === post.author.id ? "/profile" : `/profile/${post.author.id}`) : "/profile";

    const typeConfig = getPostTypeConfig(post.postType);

    // Like state
    const [isLiked, setIsLiked] = useState(post.hasLiked || false);
    const [likeCount, setLikeCount] = useState(post.likes);

    // Comments state
    const [commentCount, setCommentCount] = useState(post.comments);
    const [commentText, setCommentText] = useState("");
    const [commentMentions, setCommentMentions] = useState<Mention[]>([]);
    const [commentGifUrl, setCommentGifUrl] = useState<string | null>(null);
    const [showCommentGifPicker, setShowCommentGifPicker] = useState(false);
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);
    const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
    const [isDeletingComment, setIsDeletingComment] = useState(false);
    const [showCommentEmojiPicker, setShowCommentEmojiPicker] = useState(false);
    const commentInputRef = useRef<{ insertText: (text: string) => void } | null>(null);

    const {
        comments,
        hasMore: hasMoreComments,
        isLoadingMore: isLoadingMoreComments,
        loadMore: loadMoreComments,
        appendComment,
        removeComment,
    } = useCommentsPagination(post.id, {
        initialComments,
        initialHasMore,
    });

    // Post content / edit / menu / delete state
    const [content, setContent] = useState(post.content);
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(post.content);
    const [editMentions, setEditMentions] = useState<Mention[]>([]);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isMenuShareOpen, setIsMenuShareOpen] = useState(false);
    const [isDeletingPost, setIsDeletingPost] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    // Share state
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const shareRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const isOwner = currentUser?.name === post.author.name;

    // Synchronize if server props change
    useEffect(() => {
        setIsLiked(post.hasLiked || false);
        setLikeCount(post.likes);
        setContent(post.content);
    }, [post.hasLiked, post.likes, post.content]);

    useEffect(() => {
        setCommentCount(post.comments);
    }, [post.comments]);

    // Close popups on click outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (shareRef.current && !shareRef.current.contains(event.target as Node)) {
                setIsShareOpen(false);
            }
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
                setIsMenuShareOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const isLikingRef = useRef(false);

    const handleLike = async () => {
        if (isLikingRef.current) return;
        isLikingRef.current = true;

        const newIsLiked = !isLiked;
        setIsLiked(newIsLiked);
        setLikeCount(prev => (newIsLiked ? prev + 1 : prev - 1));

        try {
            await postService.toggleLike(post.id);
        } catch (error) {
            console.error("Like error:", error);
            // Rollback on error
            setIsLiked(!newIsLiked);
            setLikeCount(prev => (!newIsLiked ? prev + 1 : prev - 1));
        } finally {
            isLikingRef.current = false;
        }
    };

    const handleShareClick = () => {
        setIsShareOpen(!isShareOpen);
        setIsMenuOpen(false);
        setIsMenuShareOpen(false);
    };

    const handleMenuClick = () => {
        setIsMenuOpen(!isMenuOpen);
        setIsShareOpen(false);
        setIsMenuShareOpen(false);
    };

    const handleDelete = () => {
        setIsMenuOpen(false);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        setIsDeletingPost(true);
        try {
            await postService.deletePost(post.id);
            setIsDeleteModalOpen(false);
            router.push("/");
        } catch (error) {
            console.error("Failed to delete post:", error);
            setFeedback("Failed to delete post.");
        } finally {
            setIsDeletingPost(false);
        }
    };

    const handleCancelDelete = () => {
        setIsDeleteModalOpen(false);
    };

    const handleEdit = () => {
        setIsEditing(true);
        setIsMenuOpen(false);
        setEditContent(content);
    };

    const handleSaveEdit = async () => {
        const serialized = serializeMentions(editContent, editMentions);
        if (serialized.trim() !== content) {
            setIsSavingEdit(true);
            try {
                await postService.updatePost(post.id, serialized);
                setContent(serialized);
            } catch (error) {
                console.error("Failed to update post:", error);
                setFeedback("Failed to update post.");
            } finally {
                setIsSavingEdit(false);
            }
        }
        setIsEditing(false);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setEditContent(content);
    };

    const handleCopyLink = async () => {
        const postUrl = getPostUrl(post.id);
        const ok = await copyPostLink(postUrl);
        if (ok) {
            setCopied(true);
            setTimeout(() => {
                setCopied(false);
                setIsShareOpen(false);
            }, 2000);
        }
    };

    const handleShareAction = async (platform: string) => {
        const postUrl = getPostUrl(post.id);
        if (platform === "LinkedIn") {
            shareToLinkedIn(postUrl);
        } else if (platform === "Email") {
            shareViaEmail(postUrl, content);
        } else if (platform === "Teams") {
            shareToTeams(postUrl, content);
        } else if (platform === "Copy") {
            await handleCopyLink();
            return;
        }
        setIsShareOpen(false);
        setIsMenuShareOpen(false);
    };

    const submitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!commentText.trim() && !commentGifUrl) || isSubmittingComment) return;

        const textToSubmit = commentText;
        const mentionsToSubmit = commentMentions;
        const serialized = serializeMentions(textToSubmit, mentionsToSubmit);
        const originalGif = commentGifUrl;

        setCommentText("");
        setCommentMentions([]);
        setCommentGifUrl(null);
        setShowCommentGifPicker(false);
        setShowCommentEmojiPicker(false);
        setIsSubmittingComment(true);

        try {
            const data = await postService.addComment(
                post.id,
                serialized,
                originalGif || undefined
            );

            if (currentUser) {
                appendComment({
                    id: data.id,
                    text: data.content,
                    author: currentUser.name,
                    authorId: currentUser.id,
                    avatar:
                        currentUser.avatar ||
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=current-user`,
                    gifUrl: data.gifUrl ?? data.gif_url ?? undefined,
                    time: new Date(data.createdAt).toLocaleDateString(),
                });

                setCommentCount((count) => count + 1);
            }
        } catch (error) {
            console.error("Comment error:", error);

            // Restore the user's comment if sending fails
            setCommentText(textToSubmit);
            setCommentMentions(mentionsToSubmit);
            setCommentGifUrl(originalGif);

            setFeedback("Failed to post comment.");
        } finally {
            setIsSubmittingComment(false);
        }
    };

    return (
        <div className="px-4 sm:px-6 py-8 max-w-2xl mx-auto">
            {feedback && <div className="mb-4"><FeedbackMessage message={feedback} onDismiss={() => setFeedback(null)} /></div>}
            {/* Back button */}
            <Link
                href="/"
                className="inline-flex items-center gap-2 mb-6 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Feed
            </Link>

            {/* Post card */}
            <div className={`rounded-2xl border ${typeConfig ? typeConfig.cardBorder : "border-border"} bg-card shadow-sm transition-all overflow-hidden`}>
                {/* Top Post Type Header Bar */}
                {typeConfig && (
                    <div className={`flex items-center justify-between px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider border-b ${typeConfig.headerBg} ${typeConfig.headerBorder} ${typeConfig.headerText}`}>
                        <div className="flex items-center gap-2">
                            <typeConfig.icon className="h-3.5 w-3.5 shrink-0" />
                            <span>{typeConfig.label}</span>
                        </div>
                    </div>
                )}

                <div className="p-4 sm:p-5">
                    {/* Author & Menu */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                            <Link
                                href={profileHref}
                                className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-border bg-secondary transition-opacity hover:opacity-85"
                                title={`View ${post.author.name}'s profile`}
                            >
                                <img
                                    src={post.author.avatar}
                                    alt={post.author.name}
                                    className="h-full w-full object-cover"
                                />
                            </Link>
                            <div className="min-w-0 flex-1">
                                <Link
                                    href={profileHref}
                                    className="font-semibold text-foreground hover:text-primary transition-colors block leading-tight text-base"
                                    title={`View ${post.author.name}'s profile`}
                                >
                                    {post.author.name}
                                </Link>
                                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                    {post.author.role} &middot; {post.timestamp}
                                </p>
                            </div>
                        </div>

                        <div className="relative" ref={menuRef}>
                            <button
                                onClick={handleMenuClick}
                                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                title="Options"
                            >
                                <MoreHorizontal className="h-5 w-5" />
                            </button>
                            {isMenuOpen && (
                                <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-border bg-card p-1 shadow-lg ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200 z-20">
                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsMenuShareOpen(!isMenuShareOpen);
                                            }}
                                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                        >
                                            <div className="flex items-center gap-2">
                                                <Share2 className="h-4 w-4 text-muted-foreground" />
                                                Share
                                            </div>
                                            <ChevronRight className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${isMenuShareOpen ? "rotate-90 sm:rotate-0 sm:translate-x-0.5" : ""}`} />
                                        </button>

                                        {isMenuShareOpen && (
                                            <div className="mt-1 sm:mt-0 sm:absolute sm:right-full sm:top-0 sm:mr-1 w-full sm:w-44 rounded-xl border border-border bg-card p-1 shadow-lg animate-in fade-in zoom-in-95 duration-150 z-30">
                                                <button
                                                    type="button"
                                                    onClick={() => handleShareAction("LinkedIn")}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-secondary"
                                                >
                                                    <Linkedin className="h-3.5 w-3.5 text-blue-600" />
                                                    LinkedIn
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleShareAction("Email")}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-secondary"
                                                >
                                                    <Mail className="h-3.5 w-3.5 text-orange-500" />
                                                    Email
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleShareAction("Teams")}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-secondary"
                                                >
                                                    <Users className="h-3.5 w-3.5 text-indigo-500" />
                                                    Teams
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleShareAction("Copy")}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-secondary"
                                                >
                                                    {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <LinkIcon className="h-3.5 w-3.5 text-muted-foreground" />}
                                                    {copied ? "Copied!" : "Copy link"}
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {isOwner && (
                                        <>
                                            <button
                                                onClick={handleEdit}
                                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                            >
                                                <Edit2 className="h-4 w-4 text-muted-foreground" />
                                                Edit
                                            </button>
                                            <button
                                                onClick={handleDelete}
                                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                                Delete
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Content */}
                    {isEditing ? (
                        <div className="mb-4">
                            <MentionInput
                                multiline
                                rows={4}
                                value={editContent}
                                onChange={setEditContent}
                                onMentionsChange={setEditMentions}
                                className="w-full rounded-xl border border-border bg-background p-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                            <div className="mt-2 flex justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={isSavingEdit}
                                    onClick={handleCancelEdit}
                                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={isSavingEdit || !editContent.trim()}
                                    onClick={handleSaveEdit}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                >
                                    {isSavingEdit ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        "Save"
                                    )}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="mb-4">
                            <HashtagText
                                text={content}
                                hashtagContext="post"
                                className={`text-base leading-relaxed whitespace-pre-line block ${
                                    typeConfig?.contentClass || "text-foreground/90"
                                } ${post.postType === 'question' ? 'text-foreground font-medium' : ''}`}
                            />
                        </div>
                    )}

                    {/* Type-Specific: Poll Widget */}
                    {post.postType === "poll" && post.pollOptions && post.pollOptions.length > 0 && (
                        <div className="mb-4">
                            <PollWidget postId={post.id} options={post.pollOptions} pollEndsAt={post.pollEndsAt} />
                        </div>
                    )}

                    {/* Image */}
                    {post.image && (
                        <div className="mb-4 overflow-hidden rounded-xl border border-border">
                            <img
                                src={post.image}
                                alt="Post image"
                                className="w-full object-cover max-h-[600px]"
                            />
                        </div>
                    )}

                    {/* GIF */}
                    {post.gifUrl && (
                        <div className="mb-4 overflow-hidden rounded-xl border border-border">
                            <img src={post.gifUrl} alt="Post GIF" className="w-full object-cover max-h-[600px]" />
                        </div>
                    )}

                    {/* Actions: Like, Comment Count, Share */}
                    <div className="flex items-center justify-between border-t border-border pt-3 relative">
                        <button
                            onClick={handleLike}
                            className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary ${isLiked ? "text-primary" : "text-muted-foreground hover:text-primary"
                                }`}
                        >
                            <ThumbsUp className={`h-4 w-4 transition-transform group-active:scale-125 ${isLiked ? "fill-current" : ""}`} />
                            <span>{likeCount} {likeCount === 1 ? "Like" : "Likes"}</span>
                        </button>

                        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground px-3 py-2">
                            <MessageCircle className="h-4 w-4" />
                            <span>{commentCount} {commentCount === 1 ? "Comment" : "Comments"}</span>
                        </div>

                        <div className="relative" ref={shareRef}>
                            <button
                                onClick={handleShareClick}
                                className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary ${isShareOpen ? "text-primary bg-secondary" : "text-muted-foreground hover:text-primary"
                                    }`}
                            >
                                <Share2 className="h-4 w-4" />
                                <span className="hidden sm:inline">Share</span>
                            </button>

                            {isShareOpen && (
                                <div className="absolute right-0 bottom-full mb-2 w-56 rounded-xl border border-border bg-card p-1 shadow-lg ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200 z-10">
                                    <button
                                        onClick={handleCopyLink}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                    >
                                        {copied ? <Check className="h-4 w-4 text-green-500" /> : <LinkIcon className="h-4 w-4" />}
                                        {copied ? "Copied!" : "Copy Link"}
                                    </button>
                                    <button
                                        onClick={() => handleShareAction("Teams")}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                    >
                                        <Users className="h-4 w-4 text-indigo-500" />
                                        Share to Teams
                                    </button>
                                    <button
                                        onClick={() => handleShareAction("Email")}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                    >
                                        <Mail className="h-4 w-4 text-orange-500" />
                                        Share via Email
                                    </button>
                                    <button
                                        onClick={() => handleShareAction("LinkedIn")}
                                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                    >
                                        <Linkedin className="h-4 w-4 text-blue-600" />
                                        Share to LinkedIn
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Comments Section */}
            <div className="mt-8 space-y-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-semibold text-foreground">
                        {commentCount > 0
                            ? `${commentCount} Comment${commentCount !== 1 ? "s" : ""}`
                            : "Comments"}
                    </h2>
                </div>

                {/* Comment Input Form */}
                <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <div className="flex gap-3 items-start">
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                            <img
                                src={currentUser?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=current-user`}
                                alt={currentUser?.name || "You"}
                                className="h-full w-full object-cover"
                            />
                        </div>
                        <form onSubmit={submitComment} className="flex-1 relative">
                            <MentionInput
                                ref={commentInputRef}
                                value={commentText}
                                onChange={setCommentText}
                                onMentionsChange={setCommentMentions}
                                placeholder="Write a comment... (type @ to mention)"
                                disabled={isSubmittingComment}
                                className="w-full rounded-2xl border border-border bg-background pl-4 pr-28 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all disabled:opacity-50"
                            />

                            {showCommentEmojiPicker && (
                                <div className="absolute bottom-full right-0 z-20 mb-2 w-full max-w-[300px] rounded-xl border border-border bg-card p-2 shadow-lg">
                                    <EmojiPicker
                                        onSelect={(emoji) => {
                                            commentInputRef.current?.insertText(emoji);
                                            setShowCommentEmojiPicker(false);
                                        }}
                                        onClose={() => setShowCommentEmojiPicker(false)}
                                    />
                                </div>
                            )}

                            <div className="absolute right-1.5 top-1.5 flex items-center gap-1 z-10">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCommentEmojiPicker((s) => !s);
                                        setShowCommentGifPicker(false);
                                    }}
                                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary"
                                    title="Add emoji"
                                >
                                    <Smile className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCommentGifPicker((s) => !s);
                                        setShowCommentEmojiPicker(false);
                                    }}
                                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary"
                                    title="Attach GIF"
                                >
                                    <Sparkles className="h-4 w-4" />
                                </button>

                                <button
                                    type="submit"
                                    disabled={(!commentText.trim() && !commentGifUrl) || isSubmittingComment}
                                    className="rounded-xl bg-primary p-1.5 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:bg-muted disabled:text-muted-foreground"
                                >
                                    {isSubmittingComment ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Send className="h-4 w-4" />
                                    )}
                                </button>
                            </div>

                            {commentGifUrl && (
                                <div className="mt-2 mb-1">
                                    <div className="inline-block max-w-[320px] overflow-hidden rounded-xl border border-border">
                                        <img src={commentGifUrl} alt="Comment GIF" className="h-auto w-full object-cover" />
                                    </div>
                                    <div className="mt-1 flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setCommentGifUrl(null)}
                                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground rounded-lg px-2 py-0.5"
                                        >
                                            <X className="h-3 w-3" />
                                            <span>Remove</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </form>
                    </div>
                </div>

                {/* Comments List */}
                {comments.length > 0 ? (
                    <div className="space-y-3">
                        {comments.map((comment) => {
                            const isCommentOwner = currentUser?.name === comment.author || (currentUser?.id && comment.authorId === currentUser.id);
                            return (
                                <div key={comment.id} className="flex gap-3 group/comment">
                                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                                        <img
                                            src={comment.avatar}
                                            alt={comment.author}
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="rounded-2xl rounded-tl-none bg-secondary/50 px-4 py-2.5 text-sm relative group/bubble">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="font-semibold text-xs text-foreground">
                                                    {comment.author}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground">
                                                    {comment.time}
                                                </span>
                                            </div>
                                            <HashtagText
                                                text={comment.text}
                                                hashtagContext="post"
                                                className="text-foreground/90 leading-relaxed whitespace-pre-line break-words block"
                                            />

                                            {comment.gifUrl && (
                                                <div className="mt-2 mb-1">
                                                    <div className="inline-block max-w-[320px] overflow-hidden rounded-xl border border-border">
                                                        <img src={comment.gifUrl} alt="Comment GIF" className="h-auto w-full object-cover" />
                                                    </div>
                                                </div>
                                            )}
                                            {isCommentOwner && (
                                                <div className="flex justify-end items-center mt-1.5 pt-1 border-t border-border/30">
                                                    <button
                                                        type="button"
                                                        onClick={() => setCommentToDelete(String(comment.id))}
                                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-red-500 transition-colors px-1.5 py-0.5 rounded hover:bg-red-500/10"
                                                        title="Delete comment"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                        <span>Delete</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {hasMoreComments && (
                            <div className="flex justify-center pt-2">
                                <button
                                    type="button"
                                    onClick={loadMoreComments}
                                    disabled={isLoadingMoreComments}
                                    className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                                >
                                    {isLoadingMoreComments ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading ...
                                        </>
                                    ) : (
                                        "load more comments"
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-10 rounded-2xl border border-dashed border-border text-muted-foreground">
                        <MessageCircle className="h-8 w-8 opacity-30 mb-2" />
                        <p className="text-sm">No comments yet. Be the first to comment!</p>
                    </div>
                )}
            </div>

            {/* Post Delete Confirmation Dialog */}
            {isDeleteModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3 mb-3 text-red-500">
                            <div className="rounded-full bg-red-500/10 p-2.5">
                                <Trash2 className="h-5 w-5" />
                            </div>
                            <h3 className="text-lg font-semibold text-foreground">Delete Post</h3>
                        </div>
                        <p className="text-sm text-muted-foreground mb-6">
                            Are you sure you want to delete this post? This action cannot be undone.
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeletingPost}
                                onClick={handleCancelDelete}
                                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeletingPost}
                                onClick={handleConfirmDelete}
                                className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isDeletingPost ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Deleting...</span>
                                    </>
                                ) : (
                                    "Delete"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Comment Delete Confirmation Dialog */}
            {commentToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3 mb-3 text-red-500">
                            <div className="rounded-full bg-red-500/10 p-2.5">
                                <Trash2 className="h-5 w-5" />
                            </div>
                            <h3 className="text-lg font-semibold text-foreground">Delete Comment</h3>
                        </div>
                        <p className="text-sm text-muted-foreground mb-6">
                            Are you sure you want to delete this comment? This action cannot be undone.
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeletingComment}
                                onClick={() => setCommentToDelete(null)}
                                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeletingComment}
                                onClick={async () => {
                                    const idToDelete = commentToDelete;
                                    setIsDeletingComment(true);
                                    try {
                                        await postService.deleteComment(idToDelete);
                                        removeComment(idToDelete);
                                        setCommentCount((count) => Math.max(0, count - 1));
                                        setCommentToDelete(null);
                                    } catch (err) {
                                        console.error("Failed to delete comment:", err);
                                        setFeedback("Failed to delete comment.");
                                    } finally {
                                        setIsDeletingComment(false);
                                    }
                                }}
                                className="rounded-xl bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {isDeletingComment ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
