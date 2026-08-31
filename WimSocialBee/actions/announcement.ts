"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { runModerationAndPersist } from "@/lib/moderation/engine";

export type AnnouncementPriority =
  | "normal"
  | "important"
  | "urgent";

export type Announcement = {
  id: string;
  title: string;
  content: string;
  author_id: string;
  author?: {
    id?: string;
    name?: string;
    image?: string;
    jobTitle?: string;
    email?: string;
  };
  is_published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
  priority: AnnouncementPriority;
  expires_at: string | null;
  target_audience?: "everyone" | "groups";
  groups?: { id: string; name: string; color: string }[];
};

async function getCurrentDbUser() {
  const session = await auth();

  if (!session?.user?.email) {
    return null;
  }

  const { data, error } = await supabase
    .from("User")
    .select("id, role")
    .eq("email", session.user.email)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

function normalizePriority(
  priority?: string | null
): AnnouncementPriority {
  if (priority === "urgent") {
    return "urgent";
  }

  if (priority === "important") {
    return "important";
  }

  return "normal";
}

function validateId(id: string) {
  const value = id.trim();

  if (!value) {
    throw new Error("Announcement ID is required");
  }

  return value;
}

function mapAnnouncement(
  announcement: any
): Announcement {
  const annGroups = Array.isArray(announcement.announcement_groups)
    ? announcement.announcement_groups.map((ag: any) => ag.group).filter(Boolean)
    : [];

  return {
    id: announcement.id,
    title: announcement.title,
    content: announcement.content,
    author_id: announcement.author_id,
    is_published: Boolean(
      announcement.is_published
    ),

    /*
     * Database column is NOT NULL.
     * We therefore type this as string.
     */
    published_at:
      announcement.published_at ??
      announcement.created_at,

    created_at: announcement.created_at,
    updated_at: announcement.updated_at,

    priority: normalizePriority(
      announcement.priority
    ),

    expires_at:
      announcement.expires_at ?? null,

    target_audience: announcement.target_audience || "everyone",
    groups: annGroups,
  };
}

/* =========================================================
   FEED
   ========================================================= */

/**
 * Used by the normal announcement feed.
 *
 * Returns ONLY:
 * - published announcements
 * - not expired announcements
 *
 * No drafts.
 * No expired announcements.
 */
const ANNOUNCEMENT_SELECT = `
  *,
  announcement_groups(group:groups(id, name, color))
`;

export async function getAnnouncements({
  offset = 0,
  limit = 50,
  priorityFilter,
}: {
  offset?: number;
  limit?: number;
  priorityFilter?: string | null;
} = {}): Promise<Announcement[]> {
  const session = await auth();
  let currentUserId = (session?.user as any)?.id;
  let isAdmin = (session?.user as any)?.role === "admin";

  if (!currentUserId && session?.user?.email) {
    const { data: dbUser } = await supabase
      .from("User")
      .select("id, role")
      .eq("email", session.user.email)
      .single();
    if (dbUser) {
      currentUserId = dbUser.id;
      isAdmin = (dbUser.role || "").toLowerCase() === "admin";
    }
  }

  const now = new Date().toISOString();

  let query = supabase
    .from("announcements")
    .select(ANNOUNCEMENT_SELECT)
    .eq("is_published", true)
    .or(
      `expires_at.is.null,expires_at.gte.${now}`
    )
    .order("published_at", {
      ascending: false,
    })
    .range(
      offset,
      offset + limit - 1
    );

  if (
    priorityFilter === "normal" ||
    priorityFilter === "important" ||
    priorityFilter === "urgent"
  ) {
    query = query.eq(
      "priority",
      priorityFilter
    );
  }

  const { data, error } = await query;

  if (error) {
    console.error(
      "[GET_ANNOUNCEMENTS_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to load announcements"
    );
  }

  const all = (data ?? []).map(
    mapAnnouncement
  );

  // Fast path: admin sees all announcements
  if (isAdmin) {
    return all.slice(0, limit);
  }

  // Lazy group lookup: check if any announcement targets groups
  const hasGroupAnnouncements = all.some(
    (a) => a.target_audience === "groups" && Array.isArray(a.groups) && a.groups.length > 0
  );

  let userGroupIds: string[] = [];
  if (currentUserId && hasGroupAnnouncements) {
    const { data: userMemberships } = await supabase
      .from('group_members')
      .select('group_id')
      .eq('user_id', currentUserId);
    if (userMemberships) {
      userGroupIds = userMemberships.map((m: any) => m.group_id);
    }
  }

  // Server-side Visibility Enforcement:
  // 1. Everyone-targeted announcements are visible to all users.
  // 2. Group-targeted announcements are only visible if user is a member of at least one targeted group.
  const announcements = all.filter((a) => {
    if (!a.target_audience || a.target_audience === "everyone") return true;
    if (a.target_audience === "groups" && Array.isArray(a.groups) && a.groups.length > 0) {
      return a.groups.some((g) => userGroupIds.includes(g.id));
    }
    return false;
  }).slice(0, limit);

  /*
   * Priority order:
   * urgent
   * important
   * normal
   *
   * Then newest first.
   */
  const priorityRank = (
    priority: AnnouncementPriority
  ) => {
    if (priority === "urgent") return 3;
    if (priority === "important") return 2;
    return 1;
  };

  announcements.sort((a, b) => {
    const priorityDifference =
      priorityRank(b.priority) -
      priorityRank(a.priority);

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    return (
      new Date(b.published_at).getTime() -
      new Date(a.published_at).getTime()
    );
  });

  return announcements;
}

/* =========================================================
   ADMIN
   ========================================================= */

/**
 * Used ONLY by admin management.
 *
 * Returns EVERYTHING:
 * - published
 * - drafts
 * - expired
 */
export async function getAllAnnouncementsAdmin({
  offset = 0,
  limit = 200,
}: {
  offset?: number;
  limit?: number;
} = {}): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from("announcements")
    .select(ANNOUNCEMENT_SELECT)
    .order("created_at", {
      ascending: false,
    })
    .range(
      offset,
      offset + limit - 1
    );

  if (error) {
    console.error(
      "[GET_ALL_ADMIN_ANNOUNCEMENTS_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to load announcements"
    );
  }

  return (data ?? []).map(
    mapAnnouncement
  );
}

/* =========================================================
   GET ONE
   ========================================================= */

export async function getAnnouncementById(
  id: string
): Promise<Announcement | null> {
  const announcementId = validateId(id);

  const { data, error } = await supabase
    .from("announcements")
    .select(ANNOUNCEMENT_SELECT)
    .eq("id", announcementId)
    .single();

  if (error?.code === "PGRST116") {
    return null;
  }

  if (error) {
    throw new Error(
      error.message ||
      "Failed to load announcement"
    );
  }

  if (!data) {
    return null;
  }

  const mapped = mapAnnouncement(data);

  if (mapped.author_id) {
    const { data: authorData } = await supabase
      .from("User")
      .select("id, name, image, jobTitle, email")
      .eq("id", mapped.author_id)
      .single();
    if (authorData) {
      mapped.author = authorData;
    }
  }

  return mapped;
}

/* =========================================================
   CREATE
   ========================================================= */

export async function createAnnouncement(
  formData: FormData
): Promise<void> {
  const user = await getCurrentDbUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  if (
    String(user.role || "").toLowerCase() !==
    "admin"
  ) {
    throw new Error("Unauthorized");
  }

  const title = String(
    formData.get("title") || ""
  ).trim();

  const content = String(
    formData.get("content") || ""
  ).trim();

  const priority = normalizePriority(
    String(
      formData.get("priority") || "normal"
    )
  );

  const target_audience = (formData.get("target_audience") as any) === "groups" ? "groups" : "everyone";
  const groupIdsJson = formData.get("groupIds") as string;
  let groupIds: string[] = [];
  if (groupIdsJson) {
    try {
      groupIds = JSON.parse(groupIdsJson);
    } catch {
      groupIds = [groupIdsJson];
    }
  }

  if (!title) {
    throw new Error("Title is required");
  }

  const now = new Date().toISOString();

  const { data: ann, error } = await supabase
    .from("announcements")
    .insert({
      title,
      content,
      author_id: user.id,
      is_published: false,
      published_at: now,
      priority,
      target_audience,
      expires_at: null,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (error) {
    console.error(
      "[CREATE_ANNOUNCEMENT_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to create announcement"
    );
  }

  // Insert targeted group links
  if (target_audience === "groups" && groupIds.length > 0 && ann) {
    const rows = groupIds.map((gId) => ({
      announcement_id: ann.id,
      group_id: gId,
    }));
    await supabase.from("announcement_groups").insert(rows);
  }

  // Execute content moderation and record flags if any
  if (ann) {
    try {
      await runModerationAndPersist({
        contentType: "announcement",
        contentId: ann.id,
        authorId: user.id,
        text: content,
        metadata: {
          title,
          priority,
        },
      });
    } catch (modErr) {
      console.error("[MODERATION_PERSIST_ERROR in createAnnouncement]", modErr);
    }
  }

  revalidatePath(
    "/admin/announcements"
  );
  revalidatePath("/announcements");
  revalidatePath("/");
}

/* =========================================================
   UPDATE
   ========================================================= */

export async function updateAnnouncement(
  formData: FormData
): Promise<void> {
  const user = await getCurrentDbUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const id = validateId(
    String(formData.get("id") || "")
  );

  const existing =
    await getAnnouncementById(id);

  if (!existing) {
    throw new Error(
      "Announcement not found"
    );
  }

  const isAdmin =
    String(user.role || "").toLowerCase() ===
    "admin";

  const isAuthor =
    existing.author_id === user.id;

  if (!isAdmin && !isAuthor) {
    throw new Error("Unauthorized");
  }

  const title = String(
    formData.get("title") || ""
  ).trim();

  const content = String(
    formData.get("content") || ""
  ).trim();

  const priority = normalizePriority(
    String(
      formData.get("priority") || "normal"
    )
  );

  const target_audience = (formData.get("target_audience") as any) === "groups" ? "groups" : "everyone";
  const groupIdsJson = formData.get("groupIds") as string;
  let groupIds: string[] = [];
  if (groupIdsJson) {
    try {
      groupIds = JSON.parse(groupIdsJson);
    } catch {
      groupIds = [groupIdsJson];
    }
  }

  if (!title) {
    throw new Error("Title is required");
  }

  const { error } = await supabase
    .from("announcements")
    .update({
      title,
      content,
      priority,
      target_audience,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    console.error(
      "[UPDATE_ANNOUNCEMENT_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to update announcement"
    );
  }

  // Update announcement_groups
  if (target_audience === "groups") {
    await supabase.from("announcement_groups").delete().eq("announcement_id", id);
    if (groupIds.length > 0) {
      const rows = groupIds.map((gId) => ({
        announcement_id: id,
        group_id: gId,
      }));
      await supabase.from("announcement_groups").insert(rows);
    }
  } else {
    await supabase.from("announcement_groups").delete().eq("announcement_id", id);
  }

  // Execute content moderation on updated announcement
  try {
    await runModerationAndPersist({
      contentType: "announcement",
      contentId: id,
      authorId: user.id,
      text: content,
      metadata: {
        title,
        priority,
      },
    });
  } catch (modErr) {
    console.error("[MODERATION_PERSIST_ERROR in updateAnnouncement]", modErr);
  }

  revalidatePath(
    "/admin/announcements"
  );
  revalidatePath("/announcements");
  revalidatePath("/");
}

/* =========================================================
   PUBLISH / UNPUBLISH
   ========================================================= */

export async function setAnnouncementPublished(
  formData: FormData
): Promise<void> {
  const user = await getCurrentDbUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const id = validateId(
    String(formData.get("id") || "")
  );

  const publish =
    String(formData.get("publish")) ===
    "true";

  const existing =
    await getAnnouncementById(id);

  if (!existing) {
    throw new Error(
      "Announcement not found"
    );
  }

  const isAdmin =
    String(user.role || "").toLowerCase() ===
    "admin";

  const isAuthor =
    existing.author_id === user.id;

  if (!isAdmin && !isAuthor) {
    throw new Error("Unauthorized");
  }

  const now = new Date().toISOString();

  /*
   * published_at is NOT NULL.
   *
   * When publishing:
   * update to now.
   *
   * When unpublishing:
   * KEEP the old published_at.
   *
   * The feed still hides it because
   * is_published becomes false.
   */
  const payload = {
    is_published: publish,
    published_at: publish
      ? now
      : existing.published_at,
    updated_at: now,
  };

  const { error } = await supabase
    .from("announcements")
    .update(payload)
    .eq("id", id);

  if (error) {
    console.error(
      "[PUBLISH_ANNOUNCEMENT_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to update publish state"
    );
  }

  revalidatePath(
    "/admin/announcements"
  );
  revalidatePath("/announcements");
  revalidatePath("/");
}

/* =========================================================
   DELETE
   ========================================================= */

export async function deleteAnnouncement(
  formData: FormData
): Promise<void> {
  const user = await getCurrentDbUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const id = validateId(
    String(formData.get("id") || "")
  );

  const existing =
    await getAnnouncementById(id);

  if (!existing) {
    throw new Error(
      "Announcement not found"
    );
  }

  const isAdmin =
    String(user.role || "").toLowerCase() ===
    "admin";

  const isAuthor =
    existing.author_id === user.id;

  if (!isAdmin && !isAuthor) {
    throw new Error("Unauthorized");
  }

  const { error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(
      "[DELETE_ANNOUNCEMENT_ERROR]",
      error
    );

    throw new Error(
      error.message ||
      "Failed to delete announcement"
    );
  }

  revalidatePath(
    "/admin/announcements"
  );
  revalidatePath("/announcements");
  revalidatePath("/");
}