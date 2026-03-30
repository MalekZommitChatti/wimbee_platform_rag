import { useState, useRef, useEffect } from "react";
import { ThumbsUp, MessageCircle, Share2, MoreHorizontal, Link as LinkIcon, Mail, Linkedin, Check, Send, Users, Trash2, Edit2, X as XIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { postService } from "@/services/PostService";

interface PostProps {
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
    onDelete?: (id: string) => void;
    onUpdate?: (id: string, content: string) => void;
}

export function PostCard({ id, author, content, timestamp, likes: initialLikes, hasLiked: initialHasLiked, comments: initialCommentsCount, image, onDelete, onUpdate }: PostProps) {
    const { currentUser } = useAuth();
    const [isLiked, setIsLiked] = useState(initialHasLiked || false);
    const [likeCount, setLikeCount] = useState(initialLikes);
    const [isCommentsOpen, setIsCommentsOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(content);
    const [commentText, setCommentText] = useState("");
    const [postComments, setPostComments] = useState<{ id: number | string; text: string; author: string; avatar: string; time: string }[]>([]);
    const [isLoadingComments, setIsLoadingComments] = useState(false);
    const [copied, setCopied] = useState(false);
    const shareRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const isOwner = currentUser?.name === author.name;

    // Fetch comments when opened
    useEffect(() => {
        if (isCommentsOpen) {
            loadComments();
        }
    }, [isCommentsOpen, id]);

    const loadComments = async () => {
        setIsLoadingComments(true);
        try {
            const comments = await postService.getComments(id);
            setPostComments(comments);
        } catch (error) {
            console.error("Failed to load comments:", error);
        } finally {
            setIsLoadingComments(false);
        }
    };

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

    const handleLike = async () => {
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
        if (confirm("Are you sure you want to delete this post?")) {
            onDelete?.(id);
        }
        setIsMenuOpen(false);
    };

    const handleEdit = () => {
        setIsEditing(true);
        setIsMenuOpen(false);
        setEditContent(content);
    };

    const handleSaveEdit = () => {
        if (editContent.trim() !== content) {
            onUpdate?.(id, editContent);
        }
        setIsEditing(false);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setEditContent(content);
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/post/${Math.random().toString(36).substr(2, 9)}`);
            setCopied(true);
            setTimeout(() => {
                setCopied(false);
                setIsShareOpen(false);
            }, 2000);
        } catch (err) {
            console.error("Failed to copy:", err);
        }
    };

    const handleShareAction = (platform: string) => {
        alert(`Sharing to ${platform} coming soon!`);
        setIsShareOpen(false);
    };

    const handleComment = () => {
        setIsCommentsOpen(!isCommentsOpen);
    };

    const submitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!commentText.trim()) return;

        const originalText = commentText;
        setCommentText("");

        try {
            await postService.addComment(id, originalText);
            await loadComments();
        } catch (error) {
            console.error("Comment error:", error);
            setCommentText(originalText);
            alert("Failed to post comment.");
        }
    };

    return (
        <div className="mb-4 rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-sm transition-all hover:shadow-md">
            <div className="mb-4 flex items-start justify-between">
                <div className="flex gap-3">
                    <div className="h-10 w-10 overflow-hidden rounded-full border border-border bg-secondary">
                        <img
                            src={author.avatar}
                            alt={author.name}
                            className="h-full w-full object-cover"
                        />
                    </div>
                    <div>
                        <h3 className="font-semibold text-foreground">{author.name}</h3>
                        <p className="text-xs text-muted-foreground">{author.role} • {timestamp}</p>
                    </div>
                </div>
                {isOwner && (
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={handleMenuClick}
                            className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                            <MoreHorizontal className="h-5 w-5" />
                        </button>
                        {isMenuOpen && (
                            <div className="absolute right-0 top-full mt-1 w-32 rounded-xl border border-border bg-card p-1 shadow-lg ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200 z-10">
                                <button
                                    onClick={handleEdit}
                                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                                >
                                    <Edit2 className="h-4 w-4" />
                                    Edit
                                </button>
                                <button
                                    onClick={handleDelete}
                                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10"
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {isEditing ? (
                <div className="mb-4">
                    <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-xl border border-border bg-background p-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        rows={3}
                    />
                    <div className="mt-2 flex justify-end gap-2">
                        <button
                            onClick={handleCancelEdit}
                            className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSaveEdit}
                            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                        >
                            Save
                        </button>
                    </div>
                </div>
            ) : (
                <p className="mb-4 text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                    {content}
                </p>
            )}

            {image && (
                <div className="mb-4 overflow-hidden rounded-xl border border-border">
                    <img src={image} alt="Post content" className="h-full w-full object-cover" />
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
                        {postComments.length > 0 ? postComments.length : initialCommentsCount} Comments
                    </span>
                    <span className="sm:hidden">
                        {postComments.length > 0 ? postComments.length : initialCommentsCount}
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

            {isCommentsOpen && (
                <div className="mt-4 space-y-4 border-t border-border pt-4 animate-in fade-in slide-in-from-top-2">
                    {postComments.length > 0 && (
                        <div className="space-y-4">
                            {postComments.map((comment) => (
                                <div key={comment.id} className="flex gap-3">
                                    <div className="h-8 w-8 overflow-hidden rounded-full border border-border bg-secondary flex-shrink-0">
                                        <img src={comment.avatar} alt={comment.author} className="h-full w-full object-cover" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="rounded-2xl rounded-tl-none bg-secondary/50 px-4 py-2 text-sm">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="font-semibold text-xs text-foreground">{comment.author}</span>
                                                <span className="text-[10px] text-muted-foreground">{comment.time}</span>
                                            </div>
                                            <p className="text-foreground/90">{comment.text}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex gap-3 items-start">
                        <div className="h-8 w-8 overflow-hidden rounded-full border border-border bg-secondary flex-shrink-0">
                            <img src={currentUser?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=current-user`} alt="You" className="h-full w-full object-cover" />
                        </div>
                        <form onSubmit={submitComment} className="flex-1 relative">
                            <input
                                type="text"
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                placeholder="Write a comment..."
                                className="w-full rounded-2xl border border-border bg-background pl-4 pr-12 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
                            />
                            <button
                                type="submit"
                                disabled={!commentText.trim()}
                                className="absolute right-1.5 top-1.5 rounded-xl bg-primary p-1.5 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:bg-muted disabled:text-muted-foreground"
                            >
                                <Send className="h-4 w-4" />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
