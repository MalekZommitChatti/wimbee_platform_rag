"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { sendEmail } from "@/lib/email";
import { messaging } from "@/lib/firebase/admin";

// ---------------------------------------------------------------------------
// Email helper with Master + Granular user_email_settings enforcement
// ---------------------------------------------------------------------------

async function sendEmailToUserIfEnabled(
    userId: string,
    subject: string,
    text: string,
    html?: string,
    type?: string
) {
    try {
        // 1. Check Master toggle on User table
        const { data: user, error } = await supabase
            .from('User')
            .select('email, emailNotifications')
            .eq('id', userId)
            .single();

        if (error) {
            console.error('[EMAIL_TO_USER_QUERY_ERROR]', error, 'userId:', userId);
            return;
        }
        if (!user || !user.email) {
            console.warn('[EMAIL_TO_USER_SKIPPED] no user or no email for', userId);
            return;
        }

        const masterEnabled = typeof (user as any).emailNotifications === 'boolean' ? (user as any).emailNotifications : true;
        if (!masterEnabled) {
            console.log('[EMAIL_TO_USER_SKIPPED] Master emailNotifications disabled for', userId);
            return;
        }

        // 2. Check Granular Email Preferences on user_email_settings table
        if (type) {
            const { data: emailSettings } = await supabase
                .from('user_email_settings')
                .select('*')
                .eq('user_id', userId)
                .single();

            if (emailSettings) {
                let isTypeEnabled = true;
                const { data: securitySettings } = await supabase
                    .from('user_security_settings')
                    .select('*')
                    .eq('user_id', userId)
                    .maybeSingle();

                switch (type) {
                    case 'comment':
                        isTypeEnabled = emailSettings.notify_comments ?? true;
                        break;
                    case 'reply':
                        isTypeEnabled = emailSettings.notify_replies ?? true;
                        break;
                    case 'like':
                        isTypeEnabled = emailSettings.notify_likes ?? true;
                        break;
                    case 'mention':
                        isTypeEnabled = emailSettings.notify_mentions ?? true;
                        break;
                    case 'connection_request':
                    case 'connect':
                        isTypeEnabled = emailSettings.notify_connection_requests ?? true;
                        break;
                    case 'connection_accepted':
                        isTypeEnabled = emailSettings.notify_connection_accepted ?? true;
                        break;
                    case 'announcement':
                        isTypeEnabled = emailSettings.notify_announcements ?? true;
                        break;
                    case 'prompt':
                        isTypeEnabled = emailSettings.notify_prompts ?? true;
                        break;
                    case 'tool':
                        isTypeEnabled = emailSettings.notify_ai_tools ?? true;
                        break;
                    case 'security_alert':
                        isTypeEnabled = (securitySettings?.security_email_alerts ?? true) && (emailSettings.notify_security_alerts ?? true);
                        break;
                    case 'new_login':
                        isTypeEnabled = (securitySettings?.security_email_alerts ?? true) && (securitySettings?.new_login_alerts ?? true) && (emailSettings.notify_new_login ?? true);
                        break;
                    case 'password_change':
                        isTypeEnabled = securitySettings?.password_change_alerts ?? true;
                        break;
                }

                if (!isTypeEnabled) {
                    console.log(`[EMAIL_TO_USER_SKIPPED] notify_${type} is disabled in usersettings for userId:`, userId);
                    return;
                }
            }
        }

        await sendEmail({ to: user.email, subject, text, html });
        console.log('[EMAIL_TO_USER_SENT]', userId, subject, `type: ${type || 'generic'}`);
    } catch (err) {
        console.error('[EMAIL_TO_USER_ERROR]', err);
    }
}

// ---------------------------------------------------------------------------
// FCM Token management (push_subscriptions table)
// ---------------------------------------------------------------------------

/**
 * Save an FCM token for the currently authenticated user.
 * Upserts into push_subscriptions with is_active = true.
 * Supports multiple devices/browsers per user.
 */
export async function saveFCMToken(token: string) {
    const session = await auth();
    if (!session?.user?.email) {
        throw new Error("Not authenticated");
    }

    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) {
        throw new Error("User not found");
    }

    const { error } = await supabase
        .from('push_subscriptions')
        .upsert(
            {
                user_id: user.id,
                token: token,
                is_active: true,
                updated_at: new Date().toISOString(),
            },
            { onConflict: 'token' }
        );

    if (error) {
        console.error("[SAVE_FCM_TOKEN_ERROR]", error);
        throw new Error(error.message);
    }

    return true;
}

/**
 * Deactivate an FCM token (is_active = false).
 * Called when the user disables push notifications.
 */
export async function deactivateFCMToken(token: string) {
    const session = await auth();
    if (!session?.user?.email) {
        return false;
    }

    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) {
        return false;
    }

    const { error } = await supabase
        .from('push_subscriptions')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('token', token)
        .eq('user_id', user.id);

    if (error) {
        console.error("[DEACTIVATE_FCM_TOKEN_ERROR]", error);
        return false;
    }

    return true;
}

// Keep legacy function signatures for backward compatibility with lib/push.ts imports
export async function savePushSubscription(subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
}) {
    // Legacy VAPID path — no-op now, FCM tokens go through saveFCMToken
    console.warn("[savePushSubscription] Legacy VAPID call ignored. Use saveFCMToken instead.");
    return true;
}

export async function removePushSubscription(endpoint: string) {
    // Legacy VAPID path — no-op now
    console.warn("[removePushSubscription] Legacy VAPID call ignored. Use deactivateFCMToken instead.");
    return true;
}

// ---------------------------------------------------------------------------
// Role-based push notification decision
// ---------------------------------------------------------------------------

/**
 * Determines whether a push notification should be sent based on actor/recipient roles.
 *
 * Rules:
 * - "Privileged" = role === "admin" (case-insensitive) OR category === "Top Management" (case-insensitive)
 * - For privileged recipients: only comment + mention → push
 * - For non-privileged recipients: push only if actor is privileged (all types: comment, like, mention, reply)
 * - Tool notifications are always allowed (access filtering happens separately)
 */
function shouldSendPush(
    actorRole: string,
    actorCategory: string | null,
    recipientRole: string,
    recipientCategory: string | null,
    notificationType: string
): boolean {
    // Tool notifications always pass the role check (access check is separate)
    if (notificationType === "tool") {
        console.log(`[FCM_PUSH_DECISION] type=tool -> allowed=true (access filtered separately)`);
        return true;
    }

    const norm = (s: string | null | undefined) => (s || "").trim().toLowerCase();
    const cleanCat = (s: string | null | undefined) => norm(s).replace(/[\s_-]/g, "");

    const isPrivilegedActor =
        norm(actorRole) === "admin" ||
        cleanCat(actorCategory) === "topmanagement";

    const isPrivilegedRecipient =
        norm(recipientRole) === "admin" ||
        cleanCat(recipientCategory) === "topmanagement";

    console.log(
        `[FCM_PUSH_DECISION] type="${notificationType}" | ` +
        `actor: role="${actorRole}", category="${actorCategory}" (isPrivileged=${isPrivilegedActor}) -> ` +
        `recipient: role="${recipientRole}", category="${recipientCategory}" (isPrivileged=${isPrivilegedRecipient})`
    );

    if (isPrivilegedRecipient) {
        // ADMIN / TOP_MANAGEMENT recipients: only comment + mention
        const allowed = notificationType === "comment" || notificationType === "mention";
        console.log(`[FCM_PUSH_DECISION] Recipient is PRIVILEGED -> allowed=${allowed} for type="${notificationType}"`);
        return allowed;
    }

    // Non-privileged recipients: only if actor is privileged
    if (isPrivilegedActor) {
        const allowed =
            notificationType === "comment" ||
            notificationType === "like" ||
            notificationType === "mention" ||
            notificationType === "reply";
        console.log(`[FCM_PUSH_DECISION] Recipient is NON-PRIVILEGED, Actor is PRIVILEGED -> allowed=${allowed} for type="${notificationType}"`);
        return allowed;
    }

    // Non-privileged actor → non-privileged recipient: no push
    console.log(`[FCM_PUSH_DECISION] Non-privileged actor -> Non-privileged recipient -> allowed=false`);
    return false;
}

// ---------------------------------------------------------------------------
// FCM push sending
// ---------------------------------------------------------------------------

/**
 * Build the push notification message for a given type.
 */
function buildPushMessage(
    type: string,
    content: string
): { title: string; body: string; link: string } {
    let parsedContent: any = null;
    try {
        if (typeof content === "string" && content.trim().startsWith("{")) {
            parsedContent = JSON.parse(content);
        }
    } catch {
        parsedContent = null;
    }

    const actorName = parsedContent?.actorName || "Someone";
    const postId = parsedContent?.postId;
    const toolName = parsedContent?.toolName || parsedContent?.message?.match(/: (.+)$/)?.[1] || "a tool";

    switch (type) {
        case "comment":
            return {
                title: "WimSocialBee",
                body: `${actorName} commented on your post.`,
                link: postId ? `/post/${postId}` : "/notifications",
            };
        case "like":
            return {
                title: "WimSocialBee",
                body: `${actorName} liked your post.`,
                link: postId ? `/post/${postId}` : "/notifications",
            };
        case "mention":
            return {
                title: "WimSocialBee",
                body: `${actorName} mentioned you in a post.`,
                link: postId ? `/post/${postId}` : "/notifications",
            };
        case "reply":
            return {
                title: "WimSocialBee",
                body: `${actorName} replied to your comment.`,
                link: postId ? `/post/${postId}` : "/notifications",
            };
        case "tool":
            return {
                title: "WimSocialBee",
                body: `A new AI Tool, ${toolName}, is now available to you.`,
                link: "/ai-tools",
            };
        default: {
            const body = parsedContent?.preview || parsedContent?.message || content;
            const link = parsedContent?.link || "/notifications";
            return { title: "WimSocialBee", body: String(body), link };
        }
    }
}

/**
 * Send an FCM push notification to all active devices of a user.
 * Queries active tokens from push_subscriptions directly.
 * Handles invalid/expired tokens by deactivating them.
 * Never throws — failures are logged and swallowed.
 */
async function sendFCMToUser(userId: string, type: string, content: string) {
    try {
        console.log(`[SEND_FCM_TO_USER] Querying active tokens for userId="${userId}"`);

        // Get all active FCM tokens for this user from push_subscriptions
        const { data: subscriptions, error } = await supabase
            .from('push_subscriptions')
            .select('id, token')
            .eq('user_id', userId)
            .eq('is_active', true);

        if (error) {
            console.error(`[SEND_FCM_TO_USER] Supabase error fetching push_subscriptions for userId="${userId}":`, error);
            return;
        }

        if (!subscriptions || subscriptions.length === 0) {
            console.warn(`[SEND_FCM_TO_USER] No active tokens found in push_subscriptions for userId="${userId}". Push skipped.`);
            return;
        }

        console.log(`[SEND_FCM_TO_USER] Found ${subscriptions.length} active token(s) for userId="${userId}"`);

        const { title, body, link } = buildPushMessage(type, content);
        console.log(`[SEND_FCM_TO_USER] Message payload: title="${title}", body="${body}", link="${link}"`);

        const sendPromises = subscriptions.map(async (sub) => {
            try {
                const response = await messaging.send({
                    token: sub.token,
                    notification: {
                        title,
                        body,
                    },
                    data: {
                        type: String(type),
                        link: String(link),
                        title: String(title),
                        body: String(body),
                    },
                    webpush: {
                        fcmOptions: {
                            link,
                        },
                        notification: {
                            title,
                            body,
                            icon: "/icon-192.png",
                        },
                    },
                });
                console.log(`[SEND_FCM_TO_USER] [SUCCESS] Firebase sent push to token (${sub.token.slice(0, 15)}...). Message ID:`, response);
            } catch (sendError: any) {
                const errorCode = sendError?.code || sendError?.errorInfo?.code || "";
                console.error(`[SEND_FCM_TO_USER] [ERROR] Firebase send error for token (${sub.token.slice(0, 15)}...):`, errorCode, sendError?.message || sendError);
                // Deactivate invalid/expired tokens
                if (
                    errorCode === "messaging/invalid-registration-token" ||
                    errorCode === "messaging/registration-token-not-registered" ||
                    errorCode === "messaging/invalid-argument"
                ) {
                    console.warn(`[FCM] Deactivating invalid token in DB for user "${userId}" (sub id: ${sub.id})`);
                    await supabase
                        .from('push_subscriptions')
                        .update({ is_active: false, updated_at: new Date().toISOString() })
                        .eq('id', sub.id);
                }
            }
        });

        await Promise.allSettled(sendPromises);
    } catch (err) {
        console.error('[FCM_PUSH_ERROR]', err);
    }
}

/**
 * Determine whether to send a push notification and send it if appropriate.
 * This implements the full role-based push rules.
 *
 * @param recipientId - The user ID of the notification recipient
 * @param actorId - The user ID of the person who performed the action (null for system notifications)
 * @param type - The notification type (comment, like, mention, reply, tool, etc.)
 * @param content - The notification content (JSON string or plain text)
 */
async function maybeSendFCMPush(
    recipientId: string,
    actorId: string | null,
    type: string,
    content: string
) {
    try {
        console.log(`[MAYBE_SEND_FCM_PUSH] Starting check: recipientId="${recipientId}", actorId="${actorId}", type="${type}"`);

        // For non-tool types, we need actor info to determine push eligibility
        if (type !== "tool" && !actorId) {
            console.warn(`[MAYBE_SEND_FCM_PUSH] Skipped: no actorId provided for type="${type}"`);
            return;
        }

        // Fetch recipient role/category/pushNotifications from DB (server-side, not from browser)
        const { data: recipient, error: recipErr } = await supabase
            .from('User')
            .select('role, category, pushNotifications')
            .eq('id', recipientId)
            .single();

        if (recipErr || !recipient) {
            console.error(`[MAYBE_SEND_FCM_PUSH] Could not find recipient in DB for id="${recipientId}":`, recipErr);
            return;
        }

        // Enforce Push Notification Preference
        const pushEnabled = typeof (recipient as any).pushNotifications === 'boolean' ? (recipient as any).pushNotifications : true;
        if (!pushEnabled) {
            console.log(`[MAYBE_SEND_FCM_PUSH] Push notifications disabled in user profile for recipientId="${recipientId}"`);
            return;
        }

        let actorRole = "";
        let actorCategory: string | null = null;

        if (actorId) {
            const { data: actor, error: actorErr } = await supabase
                .from('User')
                .select('role, category')
                .eq('id', actorId)
                .single();

            if (actorErr || !actor) {
                console.error(`[MAYBE_SEND_FCM_PUSH] Could not find actor in DB for id="${actorId}":`, actorErr);
                return;
            }
            actorRole = actor.role || "";
            actorCategory = (actor.category as string) || null;
        }

        const recipientRole = recipient.role || "";
        const recipientCategory = (recipient.category as string) || null;

        if (!shouldSendPush(actorRole, actorCategory, recipientRole, recipientCategory, type)) {
            console.log(`[MAYBE_SEND_FCM_PUSH] Push rejected by role rules for recipientId="${recipientId}"`);
            return;
        }

        console.log(`[MAYBE_SEND_FCM_PUSH] Push APPROVED by role rules. Proceeding to send...`);
        await sendFCMToUser(recipientId, type, content);
    } catch (err) {
        console.error('[MAYBE_SEND_FCM_PUSH_ERROR]', err);
    }
}

// ---------------------------------------------------------------------------
// Core notification CRUD (mostly unchanged)
// ---------------------------------------------------------------------------

export async function getNotifications(options?: { offset?: number; limit?: number }) {
    const session = await auth();
    if (!session?.user?.email) return options ? { notifications: [], hasMore: false } : [];

    let userId = (session.user as any)?.id;
    if (!userId) {
        const { data: user, error: uError } = await supabase
            .from('User')
            .select('id')
            .eq('email', session.user.email)
            .single();

        if (uError || !user) return options ? { notifications: [], hasMore: false } : [];
        userId = user.id;
    }

    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? 20;

    let query = supabase
        .from('Notification')
        .select('*')
        .eq('userId', userId)
        .neq('type', 'chat')
        .order('createdAt', { ascending: false });

    if (options) {
        query = query.range(offset, offset + limit);
    }

    const { data: notifications, error } = await query;

    if (error) {
        return options ? { notifications: [], hasMore: false } : [];
    }

    const rows = notifications || [];
    const page = options ? rows.slice(0, limit) : rows;
    const parsed = page.map(n => {
        let displayContent = n.content;
        let postId: string | undefined;
        let link: string | undefined;
        let actorName: string | undefined;
        let actorAvatar: string | undefined;
        let conversationId: string | undefined;
        let senderId: string | undefined;
        let messageId: string | undefined;

        if (typeof n.content === "string" && n.content.trim().startsWith("{")) {
            try {
                const parsed = JSON.parse(n.content);
                displayContent = parsed.preview || parsed.message || parsed.text || n.content;
                postId = parsed.postId;
                link = parsed.link || (parsed.postId ? `/post/${parsed.postId}` : undefined);
                actorName = parsed.actorName;
                actorAvatar = parsed.actorAvatar;
                conversationId = parsed.conversationId;
                senderId = parsed.senderId;
                messageId = parsed.messageId;
                if (!link && conversationId) {
                    link = `/messages?conversation=${conversationId}`;
                }
            } catch {
                displayContent = n.content;
            }
        }

        if (!link && postId) {
            link = `/post/${postId}`;
        }

        return {
            id: n.id,
            type: n.type as "like" | "comment" | "mention" | "post" | "tool" | "prompt" | "chat",
            content: displayContent,
            postId,
            link,
            actorName,
            actorAvatar,
            conversationId,
            senderId,
            messageId,
            timestamp: new Date(n.createdAt).toISOString(),
            read: n.read
        };
    });

    if (options) {
        return {
            notifications: parsed,
            hasMore: rows.length > limit
        };
    }

    return parsed;
}

export async function markNotificationAsRead(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { error } = await supabase
        .from('Notification')
        .update({ read: true })
        .eq('id', id);

    if (error) throw new Error(error.message);

    revalidatePath("/");
}

export async function markAllNotificationsAsRead() {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: uError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (uError || !user) throw new Error("User not found");

    const { error } = await supabase
        .from('Notification')
        .update({ read: true })
        .eq('userId', user.id)
        .eq('read', false);

    if (error) throw new Error(error.message);

    revalidatePath("/");
}

/**
 * Create an in-app notification and dispatch push + email as additional channels.
 *
 * @param userId - Recipient user ID
 * @param type - Notification type
 * @param content - Content (JSON string or plain text)
 * @param actorId - Optional: the user who performed the action (for push role logic)
 */
export async function createNotification(userId: string, type: string, content: string, actorId?: string) {
    let parsedContent: any = null;
    try {
        if (typeof content === "string" && content.trim().startsWith("{")) {
            parsedContent = JSON.parse(content);
        }
    } catch {
        parsedContent = null;
    }

    if (type === "chat" && parsedContent?.messageId && parsedContent?.conversationId) {
        const { data: existing } = await supabase
            .from('Notification')
            .select('id')
            .eq('userId', userId)
            .eq('type', 'chat')
            .like('content', `"%\"messageId\":\"${parsedContent.messageId}\"%`)
            .limit(1);

        if (existing && existing.length > 0) {
            return existing[0];
        }
    }

    const { data: n, error } = await supabase
        .from('Notification')
        .insert({
            id: crypto.randomUUID(),
            userId,
            type,
            content
        })
        .select()
        .single();

    if (error) {
        console.error("[CREATE_NOTIFICATION_ERROR]", error);
        throw new Error(error.message);
    }

    // Broadcast real-time event to user's dedicated channel
    try {
        const channel = supabase.channel(`user-notifications-${userId}`);
        await channel.send({
            type: 'broadcast',
            event: 'new-notification',
            payload: n
        });
        await supabase.removeChannel(channel);
    } catch (realtimeErr) {
        console.error("[REALTIME_BROADCAST_ERROR]", realtimeErr);
    }

    // Attempt to also send an email for certain notification types (non-blocking)
    try {
        if (
            type === 'comment' ||
            type === 'reply' ||
            type === 'like' ||
            type === 'tool' ||
            type === 'post' ||
            type === 'mention' ||
            type === 'announcement' ||
            type === 'prompt' ||
            type === 'security_alert' ||
            type === 'new_login' ||
            type === 'connection_request' ||
            type === 'connect' ||
            type === 'connection_accepted'
        ) {
            // Build a simple subject and text from parsed content when available
            const subject = parsedContent?.message ? parsedContent.message : `New ${type} notification`;
            const text = parsedContent?.message || parsedContent?.preview || (typeof content === 'string' ? content : '');
            await sendEmailToUserIfEnabled(userId, subject, text as string, undefined, type);
        }
    } catch (emailErr) {
        // Log and continue - email failure should not interrupt user flow
        console.error('[CREATE_NOTIFICATION_EMAIL_ERROR]', emailErr);
    }

    // FCM push notification (role-based, non-blocking)
    try {
        // Determine actor ID: prefer explicit param, then parse from content, then session
        let resolvedActorId = actorId || null;
        if (!resolvedActorId && parsedContent?.actorId) {
            resolvedActorId = parsedContent.actorId;
        }
        if (!resolvedActorId) {
            try {
                const session = await auth();
                if (session?.user) {
                    resolvedActorId = (session.user as any)?.id || null;
                }
            } catch {
                // Ignore auth errors for push
            }
        }

        await maybeSendFCMPush(userId, resolvedActorId, type, content);
    } catch (pushErr) {
        console.error('[CREATE_NOTIFICATION_PUSH_ERROR]', pushErr);
    }

    revalidatePath("/");
    return n;
}

export async function notifyAllUsers(type: "post" | "tool" | "prompt", content: string) {
    try {
        // 1. Get all users
        const { data: users, error: uError } = await supabase
            .from('User')
            .select('id');

        if (uError || !users) {
            console.error("Failed to fetch users for notification:", uError);
            return;
        }

        const session = await auth();
        const excludeUserId = (session?.user as any)?.id;

        // 2. Create notifications for each user (except the creator if session exists)
        const notifications = users
            .filter(u => u.id !== excludeUserId)
            .map(u => ({
                id: crypto.randomUUID(),
                userId: u.id,
                type,
                content
            }));

        if (notifications.length === 0) return;

        console.log(`[NOTIFY_ALL_USERS] Preparing to insert ${notifications.length} notifications...`);
        const { data: insertedList, error: nError } = await supabase
            .from('Notification')
            .insert(notifications)
            .select();

        if (nError) {
            console.error("[NOTIFY_ALL_USERS_ERROR]", nError);
        } else {
            console.log("[NOTIFY_ALL_USERS] Success");
            // Broadcast realtime notifications to all recipients
            if (insertedList && insertedList.length > 0) {
                for (const item of insertedList) {
                    try {
                        const channel = supabase.channel(`user-notifications-${item.userId}`);
                        await channel.send({
                            type: 'broadcast',
                            event: 'new-notification',
                            payload: item
                        });
                        await supabase.removeChannel(channel);
                    } catch (err) {
                        console.error("[NOTIFY_ALL_REALTIME_ERROR]", err);
                    }
                }
            }
        }

        // For broad notifications (post/prompt), emailing all users may be heavy; skip automatic emailing here.
        // Use more specific flows (createTool / createPost / addComment) to send targeted emails where appropriate.

        //revalidatePath("/");
    } catch (error) {
        console.error("[NOTIFY_ALL_USERS_CATCH]", error);
    }
}

/**
 * Send FCM push notifications for a new AI Tool to all users who have access.
 * Access is determined by the user's role + category features.
 */
export async function sendPushForNewTool(tool: { name: string }) {
    try {
        const { data: users, error: uErr } = await supabase
            .from('User')
            .select('id, role, category, pushNotifications');

        if (uErr || !users) {
            console.error('[PUSH_NEW_TOOL] failed to fetch users', uErr);
            return;
        }

        const session = await auth();
        const excludeUserId = (session?.user as any)?.id;

        for (const u of users) {
            try {
                // Skip the creator
                if (u.id === excludeUserId) continue;

                const pushEnabled = typeof (u as any).pushNotifications === 'boolean' ? (u as any).pushNotifications : true;
                if (!pushEnabled) continue;

                // If user role is 'user', check category-based tool access
                if (u.role === 'user') {
                    const category = (u.category as string) || 'Public';
                    const { getFeaturesForCategory } = await import('@/actions/role');
                    const features = await getFeaturesForCategory(category);
                    if (features && features.allowed_tools && !features.allowed_tools.includes(tool.name)) {
                        // User does not have access to this tool — skip
                        continue;
                    }
                }

                // Send FCM push (non-blocking per user)
                const content = JSON.stringify({
                    message: `A new AI Tool, ${tool.name}, is now available to you.`,
                    toolName: tool.name,
                });
                await maybeSendFCMPush(u.id, null, "tool", content);
            } catch (innerErr) {
                console.error('[PUSH_NEW_TOOL_ERROR]', innerErr, 'for user', u.id);
            }
        }
    } catch (err) {
        console.error('[PUSH_NEW_TOOL_CATCH]', err);
    }
}

export async function sendEmailsForNewTool(tool: { id: string; name: string; description?: string; href?: string }) {
    try {
        // Determine eligible users based on role/category features
        const { data: users, error: uErr } = await supabase
            .from('User')
            .select('id, email, role, category, emailNotifications');

        if (uErr || !users) {
            console.error('[SEND_TOOL_EMAILS] failed to fetch users', uErr);
            return;
        }

        // For each user, determine if they are allowed to see the tool (reuse role features logic)
        for (const u of users) {
            try {
                // If email not present, skip
                if (!u.email) continue;

                // If user role is 'user', filter by category features
                if ((u.role as any) === 'user') {
                    const category = (u.category as string) || 'Public';
                    const { getFeaturesForCategory } = await import('@/actions/role');
                    const features = await getFeaturesForCategory(category);
                    if (features && features.allowed_tools && !features.allowed_tools.includes(tool.name)) {
                        // not allowed for this user
                        continue;
                    }
                }

                const subject = `New AI Tool available: ${tool.name}`;
                const text = `${tool.description || ''}\n\nOpen: ${tool.href || `/ai-tools/${tool.id}`}`;

                // Keep this centralized so master and granular email settings are enforced
                await sendEmailToUserIfEnabled(u.id, subject, text, undefined, 'tool');
            } catch (errInner) {
                console.error('[SEND_TOOL_EMAIL_ERROR]', errInner, 'for user', u?.id || u?.email);
                // continue
            }
        }
    } catch (err) {
        console.error('[SEND_TOOL_EMAILS_CATCH]', err);
    }
}

export async function sendEmailsForNewPrompt(prompt: { id: string; title: string; description?: string; href?: string }) {
    try {
        const { data: users, error: uErr } = await supabase
            .from('User')
            .select('id, email, role, category, emailNotifications');

        if (uErr || !users) {
            console.error('[SEND_PROMPT_EMAILS] failed to fetch users', uErr);
            return;
        }

        for (const u of users) {
            try {
                if (!u.email) continue;

                if ((u.role as any) === 'user') {
                    const category = (u.category as string) || 'Public';
                    const { getFeaturesForCategory } = await import('@/actions/role');
                    const features = await getFeaturesForCategory(category);
                    if (features && features.allowed_prompts && !features.allowed_prompts.includes(prompt.title) && !features.allowed_prompts.includes(category)) {
                        continue;
                    }
                }

                const subject = `New AI Prompt available: ${prompt.title}`;
                const text = `${prompt.description || ''}\n\nOpen: ${prompt.href || `/prompts`}`;
                await sendEmailToUserIfEnabled(u.id, subject, text, undefined, 'prompt');
            } catch (errInner) {
                console.error('[SEND_PROMPT_EMAIL_ERROR]', errInner, 'for user', u?.id || u?.email);
            }
        }
    } catch (err) {
        console.error('[SEND_PROMPT_EMAILS_CATCH]', err);
    }
}

export async function deleteNotifications(notificationIds: string[]) {
    if (!notificationIds || notificationIds.length === 0) return [];

    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error: userError } = await supabase
        .from('User')
        .select('id')
        .eq('email', session.user.email)
        .single();

    if (userError || !user) throw new Error("User not found");

    const { data, error } = await supabase
        .from('Notification')
        .delete()
        .in('id', notificationIds)
        .eq('userId', user.id)
        .select('id');

    if (error) throw new Error(error.message);

    revalidatePath("/notifications");
    revalidatePath("/");
    return data || [];
}
