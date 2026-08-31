"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export interface GroupItem {
    id: string;
    name: string;
    description: string | null;
    color: string;
    created_by?: string | null;
    created_at: string;
    updated_at: string;
    member_count: number;
    members?: {
        id: string;
        user_id: string;
        name: string;
        email: string;
        avatar: string;
        jobTitle: string;
        role: string;
        created_at?: string;
    }[];
}

/** Check if current user is admin or authorized management role */
async function checkAdminOrManagement() {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: user, error } = await supabase
        .from('User')
        .select('id, role, category')
        .eq('email', session.user.email)
        .single();

    if (error || !user) throw new Error("User not found");

    const isAdmin = (user.role || "").toLowerCase() === "admin";
    const isManagement = user.category === "Top Management" || user.category === "Management";

    if (!isAdmin && !isManagement) {
        throw new Error("Unauthorized - Admin or Management only");
    }

    return user;
}

/** Get all groups with member counts */
export async function getGroups(): Promise<GroupItem[]> {
    try {
        const { data: groups, error } = await supabase
            .from('groups')
            .select(`
                id,
                name,
                description,
                color,
                created_by,
                created_at,
                updated_at,
                group_members(id, user_id)
            `)
            .order('name', { ascending: true });

        if (error) {
            // Graceful fallback if table doesn't exist yet
            if (error.code === '42P01' || error.message.includes('does not exist')) {
                console.warn("[getGroups] 'groups' table does not exist yet.");
                return [];
            }
            console.error("[getGroups] Error:", error.message);
            return [];
        }

        return (groups || []).map((g: any) => ({
            id: g.id,
            name: g.name,
            description: g.description,
            color: g.color || '#3b82f6',
            created_by: g.created_by,
            created_at: g.created_at || new Date().toISOString(),
            updated_at: g.updated_at || new Date().toISOString(),
            member_count: Array.isArray(g.group_members) ? g.group_members.length : 0,
        }));
    } catch (err) {
        console.error("[getGroups] Exception:", err);
        return [];
    }
}

/** Get single group with full member list details */
export async function getGroupById(groupId: string): Promise<GroupItem | null> {
    try {
        const { data: group, error } = await supabase
            .from('groups')
            .select(`
                id,
                name,
                description,
                color,
                created_by,
                created_at,
                updated_at
            `)
            .eq('id', groupId)
            .single();

        if (error || !group) {
            console.error("[getGroupById] Group query error:", error?.message);
            return null;
        }

        // Step 1: Fetch memberships from group_members
        const { data: memberships, error: membershipError } = await supabase
            .from('group_members')
            .select('id, user_id, added_by, created_at')
            .eq('group_id', groupId)
            .order('created_at', { ascending: false });

        console.log("[getGroupById] groupId:", groupId, "memberships count:", memberships?.length, "error:", membershipError?.message);

        if (membershipError) {
            console.error("[getGroupById] Memberships error:", membershipError.message);
        }

        const memberRows = memberships || [];

        if (memberRows.length === 0) {
            return {
                id: group.id,
                name: group.name,
                description: group.description,
                color: group.color || '#3b82f6',
                created_by: group.created_by,
                created_at: group.created_at,
                updated_at: group.updated_at,
                member_count: 0,
                members: [],
            };
        }

        // Step 2: Batch fetch corresponding users from User table
        const userIds = memberRows.map((m: any) => m.user_id).filter(Boolean);
        const usersById = new Map<string, any>();

        if (userIds.length > 0) {
            const { data: users, error: usersError } = await supabase
                .from('User')
                .select('id, name, email, image, jobTitle, role')
                .in('id', userIds);

            if (usersError) {
                console.error("[getGroupById] Users batch query error:", usersError.message);
            }

            if (users) {
                users.forEach((u: any) => usersById.set(u.id, u));
            }
        }

        // Map every membership row — membership never disappears even if User profile lookup is incomplete
        const mappedMembers = memberRows.map((member: any) => {
            const user = usersById.get(member.user_id);
            return {
                id: member.id,
                user_id: member.user_id,
                name: user?.name || "Unknown Member",
                email: user?.email || "",
                avatar: user?.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.email || member.user_id}`,
                jobTitle: user?.jobTitle || "Team Member",
                role: user?.role || "user",
                created_at: member.created_at || new Date().toISOString(),
            };
        });

        return {
            id: group.id,
            name: group.name,
            description: group.description,
            color: group.color || '#3b82f6',
            created_by: group.created_by,
            created_at: group.created_at,
            updated_at: group.updated_at,
            member_count: memberRows.length,
            members: mappedMembers,
        };
    } catch (err) {
        console.error("[getGroupById] Exception:", err);
        return null;
    }
}

/** Get groups that a user belongs to */
export async function getUserGroups(userId?: string): Promise<{ id: string; name: string; color: string }[]> {
    try {
        let targetUserId = userId;
        if (!targetUserId) {
            const session = await auth();
            if (!session?.user?.email) return [];

            // Prefer the id embedded in the session (avoids an extra DB round-trip)
            targetUserId = (session.user as any)?.id;

            if (!targetUserId) {
                const { data: user } = await supabase
                    .from('User')
                    .select('id')
                    .eq('email', session.user.email)
                    .single();
                if (!user) return [];
                targetUserId = user.id;
            }
        }

        const { data: memberships, error } = await supabase
            .from('group_members')
            .select(`
                group:groups(id, name, color)
            `)
            .eq('user_id', targetUserId);

        if (error || !memberships) return [];

        return memberships
            .map((m: any) => m.group)
            .filter(Boolean);
    } catch (err) {
        console.error("[getUserGroups] Exception:", err);
        return [];
    }
}

/** Create a new group (Admin/Management only) */
export async function createGroup(data: { name: string; description?: string; color?: string }) {
    const currentUser = await checkAdminOrManagement();

    const trimmedName = data.name?.trim();
    if (!trimmedName) throw new Error("Group name is required");

    const { data: group, error } = await supabase
        .from('groups')
        .insert({
            name: trimmedName,
            description: data.description?.trim() || null,
            color: data.color || '#3b82f6',
            created_by: currentUser.id,
            updated_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (error) {
        console.error("[createGroup] Error:", error.message);
        if (error.code === '23505') throw new Error("A group with this name already exists.");
        throw new Error(error.message);
    }

    revalidatePath("/admin/groups");
    return group;
}

/** Update an existing group (Admin/Management only) */
export async function updateGroup(groupId: string, data: { name: string; description?: string; color?: string }) {
    await checkAdminOrManagement();

    const trimmedName = data.name?.trim();
    if (!trimmedName) throw new Error("Group name is required");

    const { data: group, error } = await supabase
        .from('groups')
        .update({
            name: trimmedName,
            description: data.description?.trim() || null,
            color: data.color || '#3b82f6',
            updated_at: new Date().toISOString(),
        })
        .eq('id', groupId)
        .select()
        .single();

    if (error) {
        console.error("[updateGroup] Error:", error.message);
        if (error.code === '23505') throw new Error("A group with this name already exists.");
        throw new Error(error.message);
    }

    revalidatePath("/admin/groups");
    return group;
}

/** Delete a group (Admin/Management only) */
export async function deleteGroup(groupId: string) {
    await checkAdminOrManagement();

    const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

    if (error) {
        console.error("[deleteGroup] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/admin/groups");
    return { success: true };
}

/** Add a user to a group (Admin/Management only) */
export async function addGroupMember(groupId: string, userId: string) {
    await checkAdminOrManagement();

    const { data, error } = await supabase
        .from('group_members')
        .insert({
            group_id: groupId,
            user_id: userId,
        })
        .select()
        .single();

    if (error) {
        if (error.code === '23505') throw new Error("User is already a member of this group.");
        console.error("[addGroupMember] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/admin/groups");
    return data;
}

/** Remove a user from a group (Admin/Management only) */
export async function removeGroupMember(groupId: string, userId: string) {
    await checkAdminOrManagement();

    const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', userId);

    if (error) {
        console.error("[removeGroupMember] Error:", error.message);
        throw new Error(error.message);
    }

    revalidatePath("/admin/groups");
    return { success: true };
}

/** Search users to add to a group (excludes already added members) */
export async function searchUsersForGroup(query: string, groupId?: string) {
    await checkAdminOrManagement();

    let dbQuery = supabase
        .from('User')
        .select('id, name, email, image, jobTitle, role, category')
        .order('name', { ascending: true })
        .limit(20);

    const trimmed = query?.trim();
    if (trimmed) {
        dbQuery = dbQuery.or(`name.ilike.%${trimmed}%,email.ilike.%${trimmed}%`);
    }

    const { data: users, error } = await dbQuery;
    if (error || !users) return [];

    let existingMemberUserIds = new Set<string>();
    if (groupId) {
        const { data: existing } = await supabase
            .from('group_members')
            .select('user_id')
            .eq('group_id', groupId);

        if (existing) {
            existing.forEach((m: any) => existingMemberUserIds.add(m.user_id));
        }
    }

    return users.map((u: any) => ({
        id: u.id,
        name: u.name || "Unknown",
        email: u.email || "",
        avatar: u.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.email}`,
        jobTitle: u.jobTitle || "Team Member",
        role: u.role || "user",
        category: u.category || "Public",
        isMember: existingMemberUserIds.has(u.id),
    }));
}
