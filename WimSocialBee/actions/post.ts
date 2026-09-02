"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { createNotification, notifyAllUsers } from "./notification";
import { runModerationAndPersist } from "@/lib/moderation/engine";
import { PostType } from "@/types/types";
import { areAcceptedConnections, canMention, getPrivacySettingsRow } from "@/lib/privacy";

function mapPost(post: any, currentUserId?: string) {
    const postGroups = Array.isArray(post.post_groups)
        ? post.post_groups
            .map((pg: any) => pg.group)
            .filter(Boolean)
        : [];

    const author = Array.isArray(post.author)
        ? post.author[0]
        : post.author;

    // Map poll options with vote counts and user-voted state
    let pollOptions: any[] | undefined = undefined;
    if (Array.isArray(post.poll_options) && post.poll_options.length > 0) {
        pollOptions = post.poll_options.map((opt: any) => {
            const votes = Array.isArray(opt.poll_votes) ? opt.poll_votes : [];
            return {
                id: opt.id,
                optionText: opt.option_text,
                voteCount: votes.length,
                hasVoted: currentUserId
                    ? votes.some((v: any) => v.user_id === currentUserId)
                    : false,
            };
        });
    }

    return {
        id: post.id,

        author: {
            id: author?.id || undefined,
            name: author?.name || "Unknown",
            role: author?.jobTitle || "Employee",
            avatar:
                author?.image ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${author?.email || post.id
                }`,
        },

        content: post.content,
        timestamp: new Date(post.createdAt).toLocaleString(),

        likes: Array.isArray(post.likes)
            ? post.likes.length
            : 0,

        hasLiked: currentUserId
            ? Array.isArray(post.likes) &&
            post.likes.some(
                (l: any) => l.userId === currentUserId
            )
            : false,

        comments:
            Array.isArray(post.comments) &&
                post.comments[0]?.count
                ? post.comments[0].count
                : 0,

        image: post.image || undefined,
        gifUrl: post.gif_url || undefined,

        audience: post.audience || "public",

        // IMPORTANT: postGroups is defined above
        groups: postGroups,

        postType: post.post_type || "discussion",
        pollOptions,
        pollEndsAt: post.poll_ends_at || undefined,

        createdAt: new Date(post.createdAt),
    };
}

const POST_SELECT = `
    id,
    content,
    image,
    gif_url,
    createdAt,
    audience,
    post_type,
    poll_ends_at,
    author:User(id, name, jobTitle, image, email),
    likes:Like(userId),
    comments:Comment(count),
    post_groups(group:groups(id, name, color)),
    poll_options(id, option_text, poll_votes(id, user_id))
`;

export async function getPosts(options?: { offset?: number; limit?: number }) {
    const session = await auth();
    let currentUserId = (session?.user as any)?.id;
    let isAdmin = (session?.user as any)?.role === "admin";

    // If session doesn't have id, fetch from DB
    if (!currentUserId && session?.user?.email) {
        const { data: dbUser } = await supabase
            .from('User')
            .select('id, role')
            .eq('email', session.user.email)
            .single();
        if (dbUser) {
            currentUserId = dbUser.id;
            isAdmin = (dbUser.role || "").toLowerCase() === "admin";
        }
    }

    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 8;

    // Fetch exactly the rows we need plus 1 to detect hasMore
    // No over-fetching multiplier — visibility is checked lazily below
    const fetchLimit = limit + 1;

    const { data: posts, error } = await supabase
        .from('Post')
        .select(POST_SELECT)
        .order('createdAt', { ascending: false })
        .range(offset, offset + fetchLimit - 1);

    if (error) {
        console.error("[GET_POSTS] Error:", error);
        throw new Error(error.message);
    }

    const rows = posts || [];

    // Fast path: admin sees everything, skip group membership lookup entirely
    if (isAdmin) {
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit);
        return {
            posts: page.map((post: any) => mapPost(post, currentUserId)),
            hasMore,
        };
    }

    // Check if any group-targeted posts exist in this page — only then fetch memberships.
    // This avoids the extra round-trip on feeds with only public posts (the common case).
    const hasGroupPosts = rows.some(
        (p: any) => p.audience === "groups" && Array.isArray(p.post_groups) && p.post_groups.length > 0
    );

    let userGroupIds: string[] = [];
    if (currentUserId && hasGroupPosts) {
        const { data: userMemberships } = await supabase
            .from('group_members')
            .select('group_id')
            .eq('user_id', currentUserId);
        if (userMemberships) {
            userGroupIds = userMemberships.map((m: any) => m.group_id);
        }
    }

    // Server-side Visibility Enforcement:
    // 1. Author sees own posts.
    // 2. Public posts are visible to all authenticated users.
    // 3. Targeted group posts are only visible if user is a member of at least one targeted group.
    const authors = Array.from(new Set(rows.map((p: any) => p.author?.id).filter(Boolean)));
    const connectedAuthors = new Set<string>();
    if (currentUserId && authors.length) {
        const { data: links } = await supabase
            .from("connections")
            .select("requester_id, receiver_id")
            .eq("status", "accepted")
            .or(`requester_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`);
        (links || []).forEach((link: any) => {
            const other = link.requester_id === currentUserId ? link.receiver_id : link.requester_id;
            connectedAuthors.add(other);
        });
    }
    const visiblePosts = rows.filter((p: any) => {
        if (currentUserId && p.author?.id === currentUserId) return true;
        if (!p.audience || p.audience === "public") return true;
        if (p.audience === "connections") return Boolean(currentUserId && connectedAuthors.has(p.author?.id));
        if (p.audience === "none") return false;

        if (p.audience === "groups" && Array.isArray(p.post_groups) && p.post_groups.length > 0) {
            return p.post_groups.some((pg: any) => pg.group?.id && userGroupIds.includes(pg.group.id));
        }

        return false;
    });

    const hasMore = visiblePosts.length > limit;
    const page = visiblePosts.slice(0, limit);

    return {
        posts: page.map((post: any) => mapPost(post, currentUserId)),
        hasMore,
    };
}

export async function getPostById(id: string) {
    const session = await auth();
    let currentUserId = (session?.user as any)?.id;
    let isAdmin = (session?.user as any)?.role === "admin";

    if (!currentUserId && session?.user?.email) {
        const { data: dbUser } = await supabase
            .from('User')
            .select('id, role')
            .eq('email', session.user.email)
            .single();
        if (dbUser) {
            currentUserId = dbUser.id;
            isAdmin = (dbUser.role || "").toLowerCase() === "admin";
        }
    }

    const { data: post, error } = await supabase
        .from('Post')
        .select(POST_SELECT)
        .eq('id', id)
        .single();

    if (error || !post) return null;

    // Server-side visibility check
    const authorId = (post.author as any)?.[0]?.id;
    if (!isAdmin && currentUserId && authorId !== currentUserId && (post.audience === "connections" || post.audience === "none")) {
        if (post.audience === "none") return null;
        if (!(await areAcceptedConnections(authorId, currentUserId))) return null;
    }
    if (!isAdmin && currentUserId && authorId !== currentUserId && post.audience === "groups") {
        const { data: userMemberships } = await supabase
            .from('group_members')
            .select('group_id')
            .eq('user_id', currentUserId);
        const userGroupIds = (userMemberships || []).map((m: any) => m.group_id);
        const canView = Array.isArray(post.post_groups) && post.post_groups.some((pg: any) => pg.group?.id && userGroupIds.includes(pg.group.id));
        if (!canView) {
            return null; // Not authorized to view group post
        }
    }

    return mapPost(post, currentUserId);
}


function extractMentionedUserIds(content: string): string[] {
    if (!content) return [];
    const ids = new Set<string>();
    const regex = /@\[([^\]]+)\]\((?:user:|id:)?([^)]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
        if (match[2]) {
            ids.add(match[2]);
        }
    }
    return Array.from(ids);
}

export async function createPost(
    content: string,
    image?: string,
    gifUrl?: string,
    audience: "public" | "connections" | "none" | "groups" = "public",
    groupIds: string[] = [],
    postType: string = "discussion",
    pollOptionTexts: string[] = [],
    pollEndsAt?: string
) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    // Validate poll requirements
    if (postType === "poll" && pollOptionTexts.length < 2) {
        throw new Error("Polls require at least 2 options");
    }

    let userId = (session.user as any)?.id;
    if (!userId) {
        const { data: user, error: uError } = await supabase
            .from('User')
            .select('id')
            .eq('email', session.user.email)
            .single();

        if (uError || !user) throw new Error("User not found");
        userId = user.id;
    }

    const privacy = await getPrivacySettingsRow(userId);
    const effectiveAudience = audience === "public"
        ? (privacy.post_visibility || "public")
        : audience;

    const { data: post, error } = await supabase
        .from('Post')
        .insert({
            content,
            image,
            gif_url: gifUrl || null,
            authorId: userId,
            audience: effectiveAudience || 'public',
            post_type: postType || 'discussion',
            poll_ends_at: postType === 'poll' && pollEndsAt ? pollEndsAt : null,
            updatedAt: new Date().toISOString()
        })
        .select(POST_SELECT)
        .single();

    if (error) throw new Error(error.message);

    // If targeted to groups, save associations into post_groups
    if (audience === "groups" && Array.isArray(groupIds) && groupIds.length > 0) {
        const postGroupRows = groupIds.map((gId) => ({
            post_id: post.id,
            group_id: gId,
        }));
        const { error: pgError } = await supabase
            .from('post_groups')
            .insert(postGroupRows);
        if (pgError) {
            console.error("[createPost] Error saving post_groups:", pgError.message);
        }
    }

    // If poll, save poll options
    if (postType === "poll" && pollOptionTexts.length >= 2) {
        const optionRows = pollOptionTexts.map((text) => ({
            post_id: post.id,
            option_text: text.trim(),
        }));
        const { error: poError } = await supabase
            .from('poll_options')
            .insert(optionRows);
        if (poError) {
            console.error("[createPost] Error saving poll_options:", poError.message);
        }
    }

    // Return the mapped post immediately for instant feed insertion
    const mapped = mapPost(post, userId);

    // Notify users in background (fire-and-forget, non-blocking)
    notifyAllUsers(
        "post",
        JSON.stringify({
            message: `${session.user.name || "Someone"} shared a new post: "${content.substring(0, 45)}..."`,
            postId: post.id,
            link: `/post/${post.id}`,
            actorName: session.user.name
        })
    ).catch((err) => console.error("[CREATE_POST_NOTIFY_ERROR]", err));

    // Notify mentioned users (excluding author, deduplicated, respecting privacy settings)
    const mentionedIds = extractMentionedUserIds(content);
    for (const mentionedId of mentionedIds) {
        if (mentionedId !== userId) {
            try {
                // Check if mentioned user allows mentions
                const { data: priv } = await supabase
                    .from('user_privacy_settings')
                    .select('who_can_mention')
                    .eq('user_id', mentionedId)
                    .single();

                if (!(await canMention(mentionedId, userId))) {
                    console.log(`[CREATE_POST_MENTION_SKIPPED] user ${mentionedId} has who_can_mention='none'`);
                    continue;
                }

                await createNotification(
                    mentionedId,
                    "mention",
                    JSON.stringify({
                        message: `${session.user.name || "Someone"} mentioned you in a post.`,
                        postId: post.id,
                        link: `/post/${post.id}`,
                        actorName: session.user.name,
                        actorId: userId
                    }),
                    userId
                );
            } catch (mErr) {
                console.error("[CREATE_POST_MENTION_ERROR]", mErr, "for user", mentionedId);
            }
        }
    }

    // Execute content moderation and record flags if any
    try {
        await runModerationAndPersist({
            contentType: 'post',
            contentId: post.id,
            authorId: userId,
            text: content,
            metadata: {
                postType,
                pollOptions: pollOptionTexts,
                audience
            }
        });
    } catch (modErr) {
        console.error("[MODERATION_PERSIST_ERROR in createPost]", modErr);
    }

    revalidatePath("/");
    return mapped;
}

export async function deletePost(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: post, error: pError } = await supabase
        .from('Post')
        .select(`
            id,
            author:User(email)
        `)
        .eq('id', id)
        .single();

    if (pError || !post) throw new Error("Post not found");

    // Check ownership
    if ((post.author as any)?.email !== session.user.email) {
        throw new Error("Unauthorized");
    }

    const { error } = await supabase
        .from('Post')
        .delete()
        .eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath("/");
    revalidatePath(`/post/${id}`);
}

export async function updatePost(id: string, content: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: post, error: pError } = await supabase
        .from('Post')
        .select(`
            id,
            content,
            author:User(email, id)
        `)
        .eq('id', id)
        .single();

    if (pError || !post || (post.author as any)?.email !== session.user.email) {
        throw new Error("Unauthorized");
    }

    const { error } = await supabase
        .from('Post')
        .update({
            content,
            updatedAt: new Date().toISOString()
        })
        .eq('id', id);

    if (error) throw new Error(error.message);

    // Notify newly mentioned users (not already present in previous post content)
    const authorId = (post.author as any)?.id || (session.user as any)?.id;
    const previousMentionedIds = new Set(extractMentionedUserIds(post.content || ""));
    const currentMentionedIds = extractMentionedUserIds(content);

    for (const mentionedId of currentMentionedIds) {
        if (mentionedId !== authorId && !previousMentionedIds.has(mentionedId)) {
            try {
                await createNotification(
                    mentionedId,
                    "mention",
                    JSON.stringify({
                        message: `${session.user.name || "Someone"} mentioned you in an updated post.`,
                        postId: id,
                        link: `/post/${id}`,
                        actorName: session.user.name,
                        actorId: authorId
                    }),
                    authorId
                );
            } catch (mErr) {
                console.error("[UPDATE_POST_MENTION_ERROR]", mErr, "for user", mentionedId);
            }
        }
    }

    // Execute content moderation on updated content
    try {
        await runModerationAndPersist({
            contentType: 'post',
            contentId: id,
            authorId,
            text: content,
            metadata: {
                postType: (post as any)?.post_type
            }
        });
    } catch (modErr) {
        console.error("[MODERATION_PERSIST_ERROR in updatePost]", modErr);
    }

    revalidatePath("/");
    revalidatePath(`/post/${id}`);
}
export async function toggleLike(postId: string) {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const userId = (session.user as any).id;

    // Fetch post to get authorId
    const { data: post, error: postError } = await supabase
        .from('Post')
        .select('authorId, content, audience')
        .eq('id', postId)
        .single();

    if (postError || !post) throw new Error("Post not found");
    if (post.authorId !== userId && post.audience === "none") {
        throw new Error("You cannot interact with this private post");
    }
    if (
        post.authorId !== userId &&
        post.audience === "connections" &&
        !(await areAcceptedConnections(post.authorId, userId))
    ) {
        throw new Error("You cannot interact with this connections-only post");
    }

    const { data: existing, error: eError } = await supabase
        .from('Like')
        .select('*')
        .eq('postId', postId)
        .eq('userId', userId)
        .single();

    if (existing) {
        await supabase
            .from('Like')
            .delete()
            .eq('id', existing.id);
    } else {
        await supabase
            .from('Like')
            .insert({ id: crypto.randomUUID(), postId, userId });

        // Notify author (if not self)
        if (post.authorId !== userId) {
            // Check if an existing like notification for this post & author already exists
            const { data: existingNotifs } = await supabase
                .from('Notification')
                .select('id')
                .eq('userId', post.authorId)
                .eq('type', 'like')
                .like('content', `%"postId":"${postId}"%`)
                .limit(1);

            if (!existingNotifs || existingNotifs.length === 0) {
                await createNotification(
                    post.authorId,
                    "like",
                    JSON.stringify({
                        message: `${session.user.name || "Someone"} liked your post.`,
                        postId: postId,
                        link: `/post/${postId}`,
                        actorName: session.user.name,
                        actorId: userId
                    }),
                    userId
                );
            }
        }
    }

    revalidatePath("/");
    revalidatePath(`/post/${postId}`);
}

export async function addComment(postId: string, content: string, gifUrl?: string) {
    const session = await auth();
    if (!session?.user) throw new Error("Not authenticated");

    const userId = (session.user as any).id;

    // Fetch post to get authorId
    const { data: post, error: postError } = await supabase
        .from('Post')
        .select('authorId, content, audience')
        .eq('id', postId)
        .single();

    if (postError || !post) throw new Error("Post not found");
    if (post.authorId !== userId && post.audience === "none") {
        throw new Error("You cannot interact with this private post");
    }
    if (
        post.authorId !== userId &&
        post.audience === "connections" &&
        !(await areAcceptedConnections(post.authorId, userId))
    ) {
        throw new Error("You cannot interact with this connections-only post");
    }

    const { data, error } = await supabase
        .from('Comment')
        .insert({
            id: crypto.randomUUID(),
            postId,
            authorId: userId,
            content,
            gif_url: gifUrl || null,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    // Notify author (if not self)
    if (post.authorId !== userId) {
        await createNotification(
            post.authorId,
            "comment",
            JSON.stringify({
                message: `${session.user.name || "Someone"} commented on your post.`,
                postId: postId,
                link: `/post/${postId}`,
                actorName: session.user.name,
                actorId: userId
            }),
            userId
        );
    }

    // Notify mentioned users in the comment (excluding commenter, deduplicated, respecting privacy settings)
    const mentionedIds = extractMentionedUserIds(content);
    for (const mentionedId of mentionedIds) {
        if (mentionedId !== userId) {
            try {
                // Check if mentioned user allows mentions
                const { data: priv } = await supabase
                    .from('user_privacy_settings')
                    .select('who_can_mention')
                    .eq('user_id', mentionedId)
                    .single();

                if (!(await canMention(mentionedId, userId))) {
                    console.log(`[ADD_COMMENT_MENTION_SKIPPED] user ${mentionedId} has who_can_mention='none'`);
                    continue;
                }

                await createNotification(
                    mentionedId,
                    "mention",
                    JSON.stringify({
                        message: `${session.user.name || "Someone"} mentioned you in a comment.`,
                        postId: postId,
                        link: `/post/${postId}`,
                        actorName: session.user.name,
                        actorId: userId
                    }),
                    userId
                );
            } catch (mErr) {
                console.error("[ADD_COMMENT_MENTION_ERROR]", mErr, "for user", mentionedId);
            }
        }
    }

    // Execute content moderation on comment
    try {
        await runModerationAndPersist({
            contentType: 'comment',
            contentId: data.id,
            authorId: userId,
            text: content,
            metadata: {
                postId
            }
        });
    } catch (modErr) {
        console.error("[MODERATION_PERSIST_ERROR in addComment]", modErr);
    }

    revalidatePath("/");
    revalidatePath(`/post/${postId}`);
    return data;
}

export async function deleteComment(commentId: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const currentUserId = (session.user as any)?.id;
    const currentUserEmail = session.user.email;

    // Fetch comment to check ownership
    const { data: comment, error: cError } = await supabase
        .from('Comment')
        .select(`
            id,
            postId,
            authorId,
            author:User(id, email)
        `)
        .eq('id', commentId)
        .single();

    if (cError || !comment) throw new Error("Comment not found");

    // Check authorization: authorId matches session user id or email matches
    const isAuthor = (comment.author as any)?.email === currentUserEmail ||
        comment.authorId === currentUserId ||
        (comment.author as any)?.id === currentUserId;

    if (!isAuthor) {
        throw new Error("Unauthorized");
    }

    const { error: dError } = await supabase
        .from('Comment')
        .delete()
        .eq('id', commentId);

    if (dError) throw new Error(dError.message);

    revalidatePath("/");
    if (comment.postId) {
        revalidatePath(`/post/${comment.postId}`);
    }
}

function mapComment(c: any) {
    return {
        id: c.id,
        text: c.content,
        author: c.author?.name || "Unknown",
        authorId: c.authorId || c.author?.id,
        avatar: c.author?.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.id}`,
        gifUrl: c.gif_url || undefined,
        time: new Date(c.createdAt).toLocaleDateString()
    };
}

export async function getComments(postId: string, options?: { offset?: number; limit?: number }) {
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 3;

    const { data: comments, error } = await supabase
        .from('Comment')
        .select(`
            id,
            content,
            gif_url,
            authorId,
            createdAt,
            author:User(id, name, image, email)
        `)
        .eq('postId', postId)
        .order('createdAt', { ascending: true })
        .range(offset, offset + limit);

    if (error) throw new Error(error.message);

    const rows = comments || [];
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        comments: page.map(mapComment),
        hasMore,
    };
}

// Fetch posts authored by a given user. Returns posts in the same shape as getPosts
export async function getPostsByUser(userId: string, options?: { offset?: number; limit?: number }) {
    const session = await auth();
    const currentUserId = (session?.user as any)?.id;
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 8;

    const { data: posts, error } = await supabase
        .from('Post')
        .select(POST_SELECT)
        .eq('authorId', userId)
        .order('createdAt', { ascending: false })
        .range(offset, offset + limit);

    if (error) {
        console.error("[GET_POSTS_BY_USER] Error:", error);
        throw new Error(error.message);
    }

    const rows = posts || [];
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        posts: page.map((post: any) => mapPost(post, currentUserId)),
        hasMore,
    };
}

// Fetch comments authored by a given user. Returns mapped comments and includes the postId and a small post preview where possible.
export async function getCommentsByUser(userId: string, options?: { offset?: number; limit?: number }) {
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 8;

    const { data: comments, error } = await supabase
        .from('Comment')
        .select(`
            id,
            content,
            gif_url,
            postId,
            createdAt,
            author:User(id, name, image, email),
            post:Post(id, content)
        `)
        .eq('authorId', userId)
        .order('createdAt', { ascending: false })
        .range(offset, offset + limit);

    if (error) {
        console.error("[GET_COMMENTS_BY_USER] Error:", error);
        throw new Error(error.message);
    }

    const rows = comments || [];
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        comments: page.map((c: any) => ({
            id: c.id,
            text: c.content,
            author: c.author?.name || "Unknown",
            authorId: c.authorId || c.author?.id,
            avatar: c.author?.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.id}`,
            gifUrl: c.gif_url || undefined,
            time: new Date(c.createdAt).toISOString(),
            postId: c.postId,
            postPreview: c.post?.content ? (typeof c.post.content === 'string' ? c.post.content.slice(0, 140) : '') : ''
        })),
        hasMore,
    };
}

// ---------------------------------------------------------------------------
// Hashtag search
// ---------------------------------------------------------------------------

/**
 * Return posts whose content contains the given hashtag (case-insensitive).
 *
 * Strategy:
 *   1. Use Supabase ilike to do a fast pre-filter in the DB.
 *   2. Post-filter in JS with a word-boundary regex to avoid false matches
 *      (e.g. #AIML must NOT match when searching for #AI).
 */
export async function getPostsByHashtag(
    hashtag: string,
    options?: { offset?: number; limit?: number }
): Promise<{ posts: any[]; hasMore: boolean }> {
    const session = await auth();
    const currentUserId = (session?.user as any)?.id;
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 8;

    // Normalise for comparison (DB search is case-insensitive via ilike)
    const normalised = hashtag.replace(/^#+/, "").toLowerCase();

    // Word-boundary guard: #AI must not match #AIML
    const boundary = new RegExp(
        `(?<![a-zA-Z0-9_])#${normalised}(?![a-zA-Z0-9_])`,
        "i"
    );

    // Fetch more rows than needed so we can filter and still know hasMore
    const fetchLimit = (limit + 1) * 4; // generous headroom for false-positive removal

    const { data: posts, error } = await supabase
        .from("Post")
        .select(POST_SELECT)
        .ilike("content", `%#${normalised}%`)
        .order("createdAt", { ascending: false })
        .range(offset, offset + fetchLimit - 1);

    if (error) {
        console.error("[GET_POSTS_BY_HASHTAG] Error:", error);
        throw new Error(error.message);
    }

    // Apply word-boundary filter
    const filtered = (posts || []).filter((p: any) =>
        boundary.test(p.content || "")
    );

    const hasMore = filtered.length > limit;
    const page = filtered.slice(0, limit);

    return {
        posts: page.map((post: any) => mapPost(post, currentUserId)),
        hasMore,
    };
}

// ---------------------------------------------------------------------------
// Poll Voting
// ---------------------------------------------------------------------------

export async function votePoll(optionId: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    let userId = (session.user as any)?.id;
    if (!userId) {
        const { data: user } = await supabase
            .from('User')
            .select('id')
            .eq('email', session.user.email)
            .single();
        if (!user) throw new Error("User not found");
        userId = user.id;
    }

    // Get the option and its post to check poll validity
    const { data: option, error: optError } = await supabase
        .from('poll_options')
        .select('id, post_id')
        .eq('id', optionId)
        .single();

    if (optError || !option) throw new Error("Poll option not found");

    // Check if poll has ended and is a poll post
    const { data: post, error: postError } = await supabase
        .from('Post')
        .select('poll_ends_at, post_type')
        .eq('id', option.post_id)
        .single();

    if (postError || !post) throw new Error("Post not found");
    if (post.post_type !== 'poll') throw new Error("Post is not a poll");

    if (post.poll_ends_at && new Date(post.poll_ends_at) < new Date()) {
        throw new Error("Poll has ended");
    }

    // Check if user already voted on this poll (enforces one vote per user per poll)
    const { data: existingVote } = await supabase
        .from('poll_votes')
        .select('id')
        .eq('post_id', option.post_id)
        .eq('user_id', userId)
        .maybeSingle();

    if (existingVote) {
        throw new Error("You have already voted on this poll");
    }

    // Cast the vote using exact schema: post_id, option_id, user_id
    const { error: voteError } = await supabase
        .from('poll_votes')
        .insert({
            post_id: option.post_id,
            option_id: optionId,
            user_id: userId,
        });

    if (voteError) throw new Error(voteError.message);

    revalidatePath("/");
    revalidatePath(`/post/${option.post_id}`);

    // Return updated poll results
    return getPollResults(option.post_id);
}

export async function getPollResults(postId: string) {
    const session = await auth();
    let currentUserId = (session?.user as any)?.id;

    if (!currentUserId && session?.user?.email) {
        const { data: dbUser } = await supabase
            .from('User')
            .select('id')
            .eq('email', session.user.email)
            .single();
        if (dbUser) currentUserId = dbUser.id;
    }

    const { data: options, error } = await supabase
        .from('poll_options')
        .select('id, option_text, poll_votes(id, user_id, option_id)')
        .eq('post_id', postId);

    if (error) throw new Error(error.message);

    return (options || []).map((opt: any) => {
        const votes = Array.isArray(opt.poll_votes) ? opt.poll_votes : [];
        return {
            id: opt.id,
            optionText: opt.option_text,
            voteCount: votes.length,
            hasVoted: currentUserId
                ? votes.some((v: any) => v.user_id === currentUserId)
                : false,
        };
    });
}
