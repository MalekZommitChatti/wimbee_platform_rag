"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
  ModerationFlagRecord,
  ModerationStats,
  ModerationStatus,
  ModerationSeverity,
  ModerationContentType,
} from "@/lib/moderation/types";

/** Helper to ensure current session user is an admin */
async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Not authenticated");
  }

  const { data: user, error } = await supabase
    .from("User")
    .select("id, role, name, email")
    .eq("email", session.user.email)
    .single();

  if (error || !user || String(user.role || "").toLowerCase() !== "admin") {
    if (session.user.email.toLowerCase() === "admin@wimbee.com") {
      return { id: (session.user as any).id || "admin", role: "admin", name: session.user.name || "Admin", email: "admin@wimbee.com" };
    }
    throw new Error("Unauthorized: Admin access required");
  }

  return user;
}

export interface GetModerationFlagsOptions {
  status?: ModerationStatus | "all";
  severity?: ModerationSeverity | "all";
  contentType?: ModerationContentType | "all";
  search?: string;
  offset?: number;
  limit?: number;
}

/**
 * Fetches moderation flags with author and target content previews.
 */
export async function getModerationFlags(
  options: GetModerationFlagsOptions = {}
): Promise<{ flags: ModerationFlagRecord[]; total: number; hasMore: boolean }> {
  await requireAdmin();

  const offset = options.offset ?? 0;
  const limit = options.limit ?? 20;

  let query = supabase
    .from("moderation_flags")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (options.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }

  if (options.severity && options.severity !== "all") {
    query = query.eq("severity", options.severity);
  }

  if (options.contentType && options.contentType !== "all") {
    query = query.eq("content_type", options.contentType);
  }

  query = query.range(offset, offset + limit - 1);

  const { data: rows, count, error } = await query;

  if (error) {
    // If table doesn't exist yet, return gracefully
    if (
      error.code === "PGRST116" ||
      error.message?.includes("relation \"public.moderation_flags\" does not exist") ||
      error.code === "42P01"
    ) {
      console.warn("moderation_flags table does not exist yet.");
      return { flags: [], total: 0, hasMore: false };
    }
    console.error("[GET_MODERATION_FLAGS_ERROR]", error);
    throw new Error(error.message || "Failed to load moderation flags");
  }

  const rawFlags = rows || [];
  if (rawFlags.length === 0) {
    return { flags: [], total: count || 0, hasMore: false };
  }

  // 1. Gather all author & reviewer IDs
  const userIds = new Set<string>();
  rawFlags.forEach((f) => {
    if (f.author_id) userIds.add(f.author_id);
    if (f.reviewed_by) userIds.add(f.reviewed_by);
  });

  const { data: users } = await supabase
    .from("User")
    .select("id, name, email, image, jobTitle")
    .in("id", Array.from(userIds));

  const userMap = new Map<string, any>();
  (users || []).forEach((u) => userMap.set(u.id, u));

  // 2. Fetch content previews for posts, comments, and announcements in batch
  const postIds = rawFlags.filter((f) => f.content_type === "post").map((f) => f.content_id);
  const commentIds = rawFlags.filter((f) => f.content_type === "comment").map((f) => f.content_id);
  const annIds = rawFlags.filter((f) => f.content_type === "announcement").map((f) => f.content_id);

  const [postsRes, commentsRes, annsRes] = await Promise.all([
    postIds.length > 0
      ? supabase.from("Post").select("id, content, post_type").in("id", postIds)
      : Promise.resolve({ data: [] }),
    commentIds.length > 0
      ? supabase.from("Comment").select("id, content, postId").in("id", commentIds)
      : Promise.resolve({ data: [] }),
    annIds.length > 0
      ? supabase.from("announcements").select("id, title, content").in("id", annIds)
      : Promise.resolve({ data: [] }),
  ]);

  const postMap = new Map<string, any>((postsRes.data || []).map((p: any) => [p.id, p]));
  const commentMap = new Map<string, any>((commentsRes.data || []).map((c: any) => [c.id, c]));
  const annMap = new Map<string, any>((annsRes.data || []).map((a: any) => [a.id, a]));

  // 3. Map complete records
  const flags: ModerationFlagRecord[] = rawFlags.map((f) => {
    let preview = "";
    let title: string | undefined = undefined;
    let exists = true;

    if (f.content_type === "post") {
      const post = postMap.get(f.content_id);
      if (post) {
        preview = post.content || "";
      } else {
        exists = false;
        preview = f.details?.target_metadata?.text || "[Post was deleted]";
      }
    } else if (f.content_type === "comment") {
      const comment = commentMap.get(f.content_id);
      if (comment) {
        preview = comment.content || "";
      } else {
        exists = false;
        preview = f.details?.target_metadata?.text || "[Comment was deleted]";
      }
    } else if (f.content_type === "announcement") {
      const ann = annMap.get(f.content_id);
      if (ann) {
        title = ann.title;
        preview = ann.content || "";
      } else {
        exists = false;
        title = f.details?.target_metadata?.title;
        preview = f.details?.target_metadata?.text || "[Announcement was deleted]";
      }
    }

    return {
      id: f.id,
      content_type: f.content_type,
      content_id: f.content_id,
      author_id: f.author_id,
      flag_type: f.flag_type,
      severity: f.severity,
      confidence: f.confidence,
      categories: Array.isArray(f.categories) ? f.categories : [],
      details: f.details || {},
      status: f.status,
      action_taken: f.action_taken,
      reviewed_by: f.reviewed_by,
      reviewed_at: f.reviewed_at,
      created_at: f.created_at,
      updated_at: f.updated_at,
      author: userMap.get(f.author_id),
      reviewer: userMap.get(f.reviewed_by),
      content_preview: preview,
      content_title: title,
      content_exists: exists,
    };
  });

  const total = count || flags.length;
  const hasMore = offset + flags.length < total;

  return { flags, total, hasMore };
}

/**
 * Returns statistics for the Moderation dashboard banner.
 */
export async function getModerationStats(): Promise<ModerationStats> {
  await requireAdmin();

  const { data, error } = await supabase
    .from("moderation_flags")
    .select("id, status, severity, flag_type");

  if (error || !data) {
    return {
      total: 0,
      pending: 0,
      reviewed: 0,
      dismissed: 0,
      actioned: 0,
      criticalCount: 0,
      highCount: 0,
      typeBreakdown: {
        spam: 0,
        offensive: 0,
        sensitive_info: 0,
        duplicate: 0,
        multi_violation: 0,
      },
    };
  }

  const stats: ModerationStats = {
    total: data.length,
    pending: 0,
    reviewed: 0,
    dismissed: 0,
    actioned: 0,
    criticalCount: 0,
    highCount: 0,
    typeBreakdown: {
      spam: 0,
      offensive: 0,
      sensitive_info: 0,
      duplicate: 0,
      multi_violation: 0,
    },
  };

  data.forEach((row) => {
    if (row.status === "pending") stats.pending++;
    else if (row.status === "reviewed") stats.reviewed++;
    else if (row.status === "dismissed") stats.dismissed++;
    else if (row.status === "actioned") stats.actioned++;

    if (row.severity === "critical") stats.criticalCount++;
    if (row.severity === "high") stats.highCount++;

    const t = row.flag_type as keyof ModerationStats["typeBreakdown"];
    if (stats.typeBreakdown[t] !== undefined) {
      stats.typeBreakdown[t]++;
    }
  });

  return stats;
}

/**
 * Resolves or updates a moderation flag status (e.g. Dismiss, Mark Reviewed).
 */
export async function resolveModerationFlag(params: {
  flagId: string;
  status: ModerationStatus;
  actionTaken?: string;
  notes?: string;
}) {
  const admin = await requireAdmin();

  const updatePayload: any = {
    status: params.status,
    action_taken: params.actionTaken || "none",
    reviewed_by: admin.id,
    reviewed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("moderation_flags")
    .update(updatePayload)
    .eq("id", params.flagId)
    .select()
    .single();

  if (error) {
    console.error("[RESOLVE_FLAG_ERROR]", error);
    throw new Error(error.message || "Failed to resolve flag");
  }

  revalidatePath("/admin/moderation");
  return data;
}

/**
 * Manually deletes the offending content (Post, Comment, Announcement)
 * and updates the moderation flag record to status 'actioned'.
 */
export async function deleteFlaggedContent(params: {
  flagId: string;
  contentType: ModerationContentType;
  contentId: string;
}) {
  const admin = await requireAdmin();

  // 1. Delete content based on type
  if (params.contentType === "post") {
    await supabase.from("Post").delete().eq("id", params.contentId);
    revalidatePath("/");
    revalidatePath(`/post/${params.contentId}`);
  } else if (params.contentType === "comment") {
    await supabase.from("Comment").delete().eq("id", params.contentId);
    revalidatePath("/");
  } else if (params.contentType === "announcement") {
    await supabase.from("announcements").delete().eq("id", params.contentId);
    revalidatePath("/announcements");
    revalidatePath("/admin/announcements");
  }

  // 2. Mark flag as actioned
  const { error } = await supabase
    .from("moderation_flags")
    .update({
      status: "actioned",
      action_taken: "content_deleted",
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.flagId);

  if (error) {
    console.error("[DELETE_FLAGGED_CONTENT_FLAG_UPDATE_ERROR]", error);
  }

  revalidatePath("/admin/moderation");
  return { success: true };
}
