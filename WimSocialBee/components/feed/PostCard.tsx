import { useState, useRef, useEffect, memo } from "react";
import {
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
    ExternalLink,
    ChevronRight,
    Loader2,
    Smile,
    Sparkles,
    X
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { postService } from "@/services/PostService";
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

interface PostProps {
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
    onDelete?: (id: string) => void;
    onUpdate?: (id: string, content: string) => void;
}

export const PostCard = memo(function PostCard({
    id,
    author,
    content,
    timestamp,
    likes: initialLikes,
    hasLiked: initialHasLiked,
    comments: initialCommentsCount,
    image,
    gifUrl,
    audience,
    groups,
    postType,
    pollOptions,
    pollEndsAt,
    onDelete,
    onUpdate
}: PostProps) {
    const router = useRouter();
    const { currentUser } = useAuth();
    const profileHref = author.id ? (currentUser?.id === author.id ? "/profile" : `/profile/${author.id}`) : "/profile";
    const [isLiked, setIsLiked] = useState(initialHasLiked || false);
    const [likeCount, setLikeCount] = useState(initialLikes);
    const [isCommentsOpen, setIsCommentsOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
    const [isDeletingComment, setIsDeletingComment] = useState(false);
    const [isDeletingPost, setIsDeletingPost] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(content);
    const [editMentions, setEditMentions] = useState<Mention[]>([]);
    const [commentText, setCommentText] = useState("");
    const [commentMentions, setCommentMentions] = useState<Mention[]>([]);
    const [commentGifUrl, setCommentGifUrl] = useState<string | null>(null);
    const [showCommentGifPicker, setShowCommentGifPicker] = useState(false);
    const [showCommentEmojiPicker, setShowCommentEmojiPicker] = useState(false);
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);
    const [commentCount, setCommentCount] = useState(initialCommentsCount);
    const commentInputRef = useRef<{ insertText: (text: string) => void } | null>(null);
    const [copied, setCopied] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const shareRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const typeConfig = getPostTypeConfig(postType);

    const {
        comments: postComments,
        hasMore: hasMoreComments,
        isLoading: isLoadingComments,
        isLoadingMore: isLoadingMoreComments,
        loadMore: loadMoreComments,
        appendComment,
        removeComment,
    } = useCommentsPagination(id, { enabled: isCommentsOpen });

    const isOwner = currentUser?.name === author.name;
    const isTruncated = content.length > 445;
    const displayedContent = isTruncated ? `${content.slice(0, 445)}...` : content;

    const handleCardClick = (e: React.MouseEvent) => {
        // If user is selecting text, do not navigate
        const selection = window.getSelection();
        if (selection && selection.toString().length > 0) {
            return;
        }

        const target = e.target as HTMLElement;
        // Do not trigger when clicking interactive elements inside the card
        if (target.closest('button, a, input, textarea, form, [data-interactive="true"]')) {
            return;
        }
        router.push(`/post/${id}`);
    };

    // Fetch comments when opened
    useEffect(() => {
        setCommentCount(initialCommentsCount);
    }, [initialCommentsCount, id]);

    // Close menus when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (shareRef.current && !shareRef.current.contains(event.target as Node)) {
                setIsShareOpen(false);
            }
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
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
        setLikeCount(prev => newIsLiked ? prev + 1 : prev - 1);

        try {
            await postService.toggleLike(id);
        } catch (error) {
            console.error("Like error:", error);
            // Rollback on error
            setIsLiked(!newIsLiked);
            setLikeCount(prev => !newIsLiked ? prev + 1 : prev - 1);
        } finally {
            isLikingRef.current = false;
        }
    };

    const handleShareClick = () => {
        setIsShareOpen(!isShareOpen);
        setIsMenuOpen(false);
    };

    const handleMenuClick = () => {
        setIsMenuOpen(!isMenuOpen);
        setIsShareOpen(false);
    };

    const handleDelete = () => {
        setIsMenuOpen(false);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        setIsDeletingPost(true);
        try {
            await onDelete?.(id);
            setIsDeleteModalOpen(false);
        } catch (error) {
            console.error("Delete error:", error);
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
                await onUpdate?.(id, serialized);
            } catch (error) {
                console.error("Save edit error:", error);
                setFeedback("Failed to save post.");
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

    const handleShareAction = async (platform: string) => {
        const postUrl = getPostUrl(id);
        if (platform === "LinkedIn") {
            shareToLinkedIn(postUrl);
        } else if (platform === "Email") {
            shareViaEmail(postUrl, content);
        } else if (platform === "Teams") {
            shareToTeams(postUrl, content);
        } else if (platform === "Copy") {
            const ok = await copyPostLink(postUrl);
            if (ok) {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            }
        }

    };

    const handleComment = () => {
        setIsCommentsOpen(!isCommentsOpen);
    };

    const submitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!commentText.trim() && !commentGifUrl) return;
        const serialized = serializeMentions(commentText, commentMentions);
        const originalText = commentText;
        const originalGif = commentGifUrl;
        setCommentText("");
        setCommentMentions([]);
        setCommentGifUrl(null);
        setShowCommentGifPicker(false);
        setShowCommentEmojiPicker(false);
        setIsSubmittingComment(true);

        try {
            const data = await postService.addComment(id, serialized, originalGif || undefined);
            if (currentUser) {
                appendComment({
                    id: data.id,
                    text: data.content,
                    author: currentUser.name,
                    authorId: currentUser.id,
                    avatar: currentUser.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=current-user`,
                    gifUrl: data.gif_url || undefined,
                    time: new Date(data.createdAt).toLocaleDateString(),
                });
                setCommentCount((count) => count + 1);
            }
        } catch (error) {
            console.error("Comment error:", error);
            setCommentText(originalText);
            setCommentGifUrl(originalGif);
            setFeedback("Failed to post comment.");
        } finally {
            setIsSubmittingComment(false);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className={`mb-4 rounded-2xl border ${typeConfig ? typeConfig.cardBorder : "border-border hover:border-border/80"} bg-card shadow-sm transition-all hover:shadow-md cursor-pointer select-text overflow-hidden`}
        >
            {/* Top Post Type Header Bar */}
            {typeConfig && (
                <div className={`flex items-center justify-between px-4 py-2 text-[11px] font-bold uppercase tracking-wider border-b ${typeConfig.headerBg} ${typeConfig.headerBorder} ${typeConfig.headerText}`}>
                    <div className="flex items-center gap-1.5">
                        <typeConfig.icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{typeConfig.label}</span>
                    </div>
                </div>
            )}

            <div className="p-3.5 sm:p-4">
                {feedback && <div className="mb-3"><FeedbackMessage message={feedback} onDismiss={() => setFeedback(null)} /></div>}
                
                {/* Author Section */}
                <div className="mb-3.5 flex items-start justify-between gap-3">
                    <div className="flex gap-3 items-center flex-1 min-w-0">
                        <Link
                            href={profileHref}
                            onClick={(e) => e.stopPropagation()}
                            className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border bg-secondary transition-opacity hover:opacity-85"
                            title={`View ${author.name}'s profile`}
                        >
                            <img
                                src={author.avatar}
                                alt={author.name}
                                className="h-full w-full object-cover"
                            />
                        </Link>
                        <div className="min-w-0 flex-1">
                            <Link
                                href={profileHref}
                                onClick={(e) => e.stopPropagation()}
                                className="font-semibold text-foreground hover:text-primary transition-colors block truncate leading-tight text-sm sm:text-base"
                                title={`View ${author.name}'s profile`}
                            >
                                {author.name}
                            </Link>
                            <div className="flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground mt-0.5">
                                <span className="truncate">{author.role}</span>
                                <span>·</span>
                                <span className="shrink-0">{timestamp}</span>
                                {groups && groups.length > 0 && (
                                    <div className="flex items-center gap-1 flex-wrap ml-0.5">
                                        {groups.map((g) => (
                                            <span
                                                key={g.id}
                                                className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[10px] font-semibold bg-secondary/80 text-foreground border border-border"
                                                title={`Visible to ${g.name}`}
                                            >
                                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: g.color || '#3b82f6' }} />
                                                {g.name}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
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
                                <Link
                                    href={`/post/${id}`}
                                    onClick={() => setIsMenuOpen(false)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                >
                                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                                    View Post
                                </Link>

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

                {/* Content Section */}
                {isEditing ? (
                    <div className="mb-3.5" onClick={(e) => e.stopPropagation()}>
                        <MentionInput
                            multiline
                            rows={3}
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
                    <div className="mb-3.5">
                        <HashtagText
                            text={displayedContent}
                            hashtagContext="post"
                            className={`text-sm leading-relaxed whitespace-pre-line block ${
                                typeConfig?.contentClass || "text-foreground/90"
                            } ${postType === 'question' ? 'text-foreground font-medium' : ''}`}
                        />
                    </div>
                )}

                {/* Type-Specific Content: Poll Widget */}
                {postType === "poll" && pollOptions && pollOptions.length > 0 && (
                    <div className="mb-3.5">
                        <PollWidget postId={id} options={pollOptions} pollEndsAt={pollEndsAt} />
                    </div>
                )}

                {/* Image */}
                {image && (
                    <div className="mb-3.5 overflow-hidden rounded-xl border border-border">
                        <img src={image} alt="Post content" className="h-full w-full object-cover max-h-[500px]" />
                    </div>
                )}

                {/* GIF */}
                {gifUrl && (
                    <div className="mb-3.5 overflow-hidden rounded-xl border border-border">
                        <img src={gifUrl} alt="Post GIF" className="h-full w-full object-cover max-h-[500px]" />
                    </div>
                )}

            <div className="flex items-center justify-between border-t border-border pt-3 relative">
                <button
                    onClick={handleLike}
                    className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary ${isLiked ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
                >
                    <ThumbsUp className={`h-4 w-4 transition-transform group-active:scale-125 ${isLiked ? "fill-current" : ""}`} />
                    <span className="hidden sm:inline">{likeCount} Likes</span>
                    <span className="sm:hidden">{likeCount}</span>
                </button>

                <button
                    onClick={handleComment}
                    className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary ${isCommentsOpen ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
                >
                    <MessageCircle className="h-4 w-4" />
                    <span className="hidden sm:inline">
                        {commentCount} Comments
                    </span>
                    <span className="sm:hidden">
                        {commentCount}
                    </span>
                </button>

                <div className="relative" ref={shareRef}>
                    <button
                        onClick={handleShareClick}
                        className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary ${isShareOpen ? "text-primary bg-secondary" : "text-muted-foreground hover:text-primary"}`}
                    >
                        <Share2 className="h-4 w-4" />
                        <span className="hidden sm:inline">Share</span>
                    </button>

                    {isShareOpen && (
                        <div className="absolute right-0 bottom-full mb-2 w-56 rounded-xl border border-border bg-card p-1 shadow-lg ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200 z-10">
                            <button
                                onClick={() => handleShareAction("Copy")}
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

            {isCommentsOpen && (
                <div className="mt-4 space-y-4 border-t border-border pt-4 animate-in fade-in slide-in-from-top-2" onClick={(e) => e.stopPropagation()}>
                    {isLoadingComments ? (
                        <div className="flex justify-center py-4">
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                        </div>
                    ) : (
                        <>
                            {postComments.length > 0 && (
                                <div className="space-y-4">
                                    {postComments.map((comment) => {
                                        const isCommentOwner = currentUser?.name === comment.author || (currentUser?.id && comment.authorId === currentUser.id);
                                        return (
                                            <div key={comment.id} className="flex gap-3 group/comment">
                                                <div className="h-8 w-8 overflow-hidden rounded-full border border-border bg-secondary flex-shrink-0">
                                                    <img src={comment.avatar} alt={comment.author} className="h-full w-full object-cover" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="rounded-2xl rounded-tl-none bg-secondary/50 px-4 py-2.5 text-sm relative group/bubble">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <span className="font-semibold text-xs text-foreground">{comment.author}</span>
                                                            <span className="text-[10px] text-muted-foreground">{comment.time}</span>
                                                        </div>
                                                        <HashtagText
                                                            text={comment.text}
                                                            hashtagContext="post"
                                                            className="text-foreground/90 whitespace-pre-line break-words leading-relaxed block"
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
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setCommentToDelete(String(comment.id));
                                                                    }}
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
                                </div>
                            )}

                            {hasMoreComments && (
                                <div className="flex justify-center">
                                    <button
                                        type="button"
                                        onClick={loadMoreComments}
                                        disabled={isLoadingMoreComments}
                                        className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                                    >
                                        {isLoadingMoreComments ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                Loading...
                                            </>
                                        ) : (
                                            "load more comments"
                                        )}
                                    </button>
                                </div>
                            )}
                        </>
                    )}

                    <div className="flex gap-3 items-start">
                        <div className="h-8 w-8 overflow-hidden rounded-full border border-border bg-secondary flex-shrink-0">
                            <img src={currentUser?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=current-user`} alt="You" className="h-full w-full object-cover" />
                        </div>
                        <form onSubmit={submitComment} className="flex-1 relative">
                            {showCommentGifPicker && (
                                <div className="mb-2 animate-in fade-in">
                                    <GifPicker
                                        onSelect={(url) => {
                                            setCommentGifUrl(url);
                                            setShowCommentGifPicker(false);
                                        }}
                                        onClose={() => setShowCommentGifPicker(false)}
                                    />
                                </div>
                            )}

                            <MentionInput
                                ref={commentInputRef}
                                value={commentText}
                                onChange={setCommentText}
                                onMentionsChange={setCommentMentions}
                                placeholder="Write a comment... (type @ to mention)"
                                className="w-full rounded-2xl border border-border bg-background pl-4 pr-12 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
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

                            {commentGifUrl && (
                                <div className="mt-2 mb-1 relative">
                                    <div className="inline-block max-w-[240px] overflow-hidden rounded-xl border border-border">
                                        <img src={commentGifUrl} alt="GIF" className="h-auto w-full object-cover" />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setCommentGifUrl(null)}
                                        className="ml-2 rounded-full bg-black/50 p-1 text-white"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </div>
                            )}

                            <div className="absolute right-1.5 top-1.5 flex items-center gap-2 z-10">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCommentEmojiPicker((current) => !current);
                                        setShowCommentGifPicker(false);
                                    }}
                                    className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"
                                    title="Add emoji"
                                >
                                    <Smile className="h-4 w-4" />
                                </button>
                                {!showCommentGifPicker && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowCommentGifPicker(true);
                                            setShowCommentEmojiPicker(false);
                                        }}
                                        className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"
                                        title="Attach GIF"
                                    >
                                        <Sparkles className="h-4 w-4" />
                                    </button>
                                )}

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
                        </form>
                    </div>
                </div>
            )}
            </div>

            {/* Post Delete Confirmation Dialog */}
            {isDeleteModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
                    onClick={(e) => e.stopPropagation()}
                >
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
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
                    onClick={(e) => e.stopPropagation()}
                >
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
});
