"use server"

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { calculatePresence, canMention, canViewVisibility } from "@/lib/privacy";

export async function getUsers() {
    const session = await auth();
    const currentEmail = session?.user?.email;

    // Check if current user is admin
    let isAdmin = false;
    let currentUserId: string | null = null;
    if (currentEmail) {
        const { data: curUser } = await supabase
            .from('User')
            .select('id, role')
            .eq('email', currentEmail)
            .single();
        if (curUser) {
            isAdmin = (curUser.role || "").toLowerCase() === 'admin';
            currentUserId = curUser.id;
        }
    }

    const { data: users, error } = await supabase
        .from('User')
        .select(`
            id, name, email, role, category, jobTitle, image, createdAt, phoneNumber, lastActiveAt,
            privacy:user_privacy_settings(*)
        `)
        .order('createdAt', { ascending: false });

    if (error) throw new Error(error.message);

    const visibleUsers = (await Promise.all((users || []).map(async (user) => {
            // Admins see everyone; users see themselves; otherwise respect search_visibility
            if (isAdmin || user.id === currentUserId) return true;
            const priv = Array.isArray(user.privacy) ? user.privacy[0] : user.privacy;
            return priv?.search_visibility !== false;
        }))).map((visible, index) => visible ? users![index] : null).filter(Boolean) as any[];

    return Promise.all(visibleUsers.map(async user => {
            const priv = Array.isArray(user.privacy) ? user.privacy[0] : user.privacy;
            const isSelfOrAdmin = isAdmin || user.id === currentUserId;
            const emailHidden = !isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.email_visibility));

            return {
                id: user.id,
                email: emailHidden ? "" : (user.email || ""),
                name: user.name || "",
                role: user.role as "admin" | "user",
                category: (user.category as string) || "Public",
                jobTitle: user.jobTitle || "",
                avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
                createdAt: new Date(user.createdAt).toISOString()
            };
        }));
}

export async function getUserById(id: string) {
    const session = await auth();
    const currentEmail = session?.user?.email;

    let isAdmin = false;
    let currentUserId: string | null = null;
    if (currentEmail) {
        const { data: curUser } = await supabase
            .from('User')
            .select('id, role')
            .eq('email', currentEmail)
            .single();
        if (curUser) {
            isAdmin = (curUser.role || "").toLowerCase() === 'admin';
            currentUserId = curUser.id;
        }
    }

    const { data: user, error } = await supabase
        .from('User')
        .select(`
            id, name, email, role, category, jobTitle, image, createdAt, phoneNumber, lastActiveAt,
            privacy:user_privacy_settings(*)
        `)
        .eq('id', id)
        .single();

    if (error && error.code !== 'PGRST116') throw new Error(error.message); // PGRST116 is not found
    if (!user) return null;

    const priv = Array.isArray(user.privacy) ? user.privacy[0] : user.privacy;
    const isSelfOrAdmin = isAdmin || user.id === currentUserId;

    // Check profile visibility
    if (!isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.profile_visibility))) {
        return {
            id: user.id,
            email: "",
            name: "Private profile",
            role: "user" as const,
            category: "Public",
            jobTitle: "",
            avatar: "",
            createdAt: "",
            isPrivate: true,
        };
    }

    const emailHidden = !isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.email_visibility));
    const phoneHidden = !isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.phone_visibility));
    const presence = calculatePresence(user.lastActiveAt, priv);

    return {
        id: user.id,
        email: emailHidden ? "" : (user.email || ""),
        phoneNumber: phoneHidden ? "" : (user.phoneNumber || ""),
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString(),
        online: presence.isOnline,
        lastActive: presence.lastActive,
    };
}

export async function getUserPrivacySettingsForUser(userId: string) {
    const { data, error } = await supabase
        .from('user_privacy_settings')
        .select('show_online_status, show_last_active')
        .eq('user_id', userId)
        .single();

    if (error || !data) {
        return { show_online_status: true, show_last_active: true };
    }

    return {
        show_online_status: data.show_online_status ?? true,
        show_last_active: data.show_last_active ?? true,
    };
}

export async function getUserByEmail(email: string) {
    const session = await auth();
    const currentEmail = session?.user?.email;

    let isAdmin = false;
    let currentUserId: string | null = null;
    if (currentEmail) {
        const { data: curUser } = await supabase
            .from('User')
            .select('id, role')
            .eq('email', currentEmail)
            .single();
        if (curUser) {
            isAdmin = (curUser.role || "").toLowerCase() === 'admin';
            currentUserId = curUser.id;
        }
    }

    const { data: user, error } = await supabase
        .from('User')
        .select(`
            id, name, email, role, category, jobTitle, image, createdAt, phoneNumber, lastActiveAt,
            privacy:user_privacy_settings(*)
        `)
        .eq('email', email)
        .single();

    if (error && error.code !== 'PGRST116') throw new Error(error.message);
    if (!user) return null;

    const priv = Array.isArray(user.privacy) ? user.privacy[0] : user.privacy;
    const isSelfOrAdmin = isAdmin || user.id === currentUserId;

    if (!isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.profile_visibility))) {
        return {
            id: user.id, email: "", name: "Private profile", role: "user" as const,
            category: "Public", jobTitle: "", avatar: "", createdAt: "", isPrivate: true,
        };
    }

    const emailHidden = !isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.email_visibility));
    const phoneHidden = !isSelfOrAdmin && !(await canViewVisibility(user.id, currentUserId, priv?.phone_visibility));
    const presence = calculatePresence(user.lastActiveAt, priv);

    return {
        id: user.id,
        email: emailHidden ? "" : (user.email || ""),
        phoneNumber: phoneHidden ? "" : (user.phoneNumber || ""),
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString(),
        online: isSelfOrAdmin || priv?.show_online_status !== false ? presence.isOnline : false,
        lastActive: isSelfOrAdmin || priv?.show_last_active !== false ? presence.lastActive : null,
    };
}

export async function createUser(userData: {
    email: string;
    name: string;
    role: string;
    category?: string;
    jobTitle: string;
    image?: string;
    password?: string;
}) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser || currentUser.role !== "admin") {
        throw new Error("Unauthorized - Admin only");
    }

    const { data: user, error } = await supabase
        .from('User')
        .insert({
            email: userData.email,
            name: userData.name,
            role: userData.role,
            category: userData.category || 'Public',
            jobTitle: userData.jobTitle,
            image: userData.image,
            password: userData.password || null,
            emailVerified: null,
            updatedAt: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath("/admin/users");

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function updateUser(id: string, updates: {
    name?: string;
    email?: string;
    role?: "admin" | "user" | string;
    category?: string;
    jobTitle?: string;
    image?: string;
}) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    // Check if user is updating their own profile or is admin
    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser) throw new Error("User not found");

    const isAdmin = (currentUser.role || "").toLowerCase() === "admin";
    if (currentUser.id !== id && !isAdmin) {
        console.error(`[UPDATE_USER] Unauthorized: Current ID ${currentUser.id} is not admin and does not match target ID ${id}`);
        throw new Error("Unauthorized");
    }

    const updatePayload: Record<string, any> = {
        updatedAt: new Date().toISOString()
    };

    if (updates.name !== undefined) updatePayload.name = updates.name;
    if (updates.email !== undefined) updatePayload.email = updates.email;
    if (updates.jobTitle !== undefined) updatePayload.jobTitle = updates.jobTitle;
    if (updates.image !== undefined) updatePayload.image = updates.image;
    if (updates.category !== undefined) updatePayload.category = updates.category;
    if (updates.role !== undefined && isAdmin) updatePayload.role = updates.role;

    const { data: user, error } = await supabase
        .from('User')
        .update(updatePayload)
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error("[UPDATE_USER_ERROR]", error);
        throw new Error(error.message);
    }

    revalidatePath("/profile");
    revalidatePath("/admin/users");

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email || user.id}`,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function deleteUser(id: string) {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");

    const { data: currentUser, error: cuError } = await supabase
        .from('User')
        .select('id, role')
        .eq('email', session.user.email)
        .single();

    if (cuError || !currentUser || currentUser.role !== "admin") {
        throw new Error("Unauthorized - Admin only");
    }

    // Prevent deleting yourself
    if (currentUser.id === id) {
        throw new Error("Cannot delete your own account");
    }

    const { error } = await supabase
        .from('User')
        .delete()
        .eq('id', id);
        
    if (error) throw new Error(error.message);

    revalidatePath("/admin/users");
}

export async function getCurrentUser() {
    const session = await auth();
    if (!session?.user?.email) return null;

    const { data: user, error } = await supabase
        .from('User')
        .select('id, email, name, role, category, jobTitle, image, createdAt, emailNotifications')
        .eq('email', session.user.email)
        .single();

    if (error || !user) return null;

    return {
        id: user.id,
        email: user.email || "",
        name: user.name || "",
        role: user.role as "admin" | "user",
        category: (user.category as string) || "Public",
        jobTitle: user.jobTitle || "",
        avatar: user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`,
        emailNotifications: typeof user.emailNotifications === 'boolean' ? user.emailNotifications : null,
        createdAt: new Date(user.createdAt).toISOString()
    };
}

export async function getEmailNotificationPreference() {
    const session = await auth();
    if (!session?.user?.email) return null;

    const { data: user, error } = await supabase
        .from('User')
        .select('emailNotifications')
        .eq('email', session.user.email)
        .single();

    if (error || !user) return null; // If column doesn't exist, supabase returns error

    return typeof (user as any).emailNotifications === 'boolean' ? (user as any).emailNotifications : null;
}

export async function updateEmailNotificationPreference(enabled: boolean) {
    const session = await auth();
    if (!session?.user?.email) throw new Error('Not authenticated');

    // Attempt to update the column on the User table. If the column does not exist, this will surface an error.
    const { data, error } = await supabase
        .from('User')
        .update({ emailNotifications: enabled, updatedAt: new Date().toISOString() })
        .eq('email', session.user.email)
        .select()
        .single();

    if (error) {
        console.error('[UPDATE_EMAIL_PREF_ERROR]', error);
        // Rethrow with a helpful message for the caller to detect missing schema
        throw new Error(error.message || 'Failed to update email notification preference');
    }

    // Revalidate profile and settings paths so UI updates
    revalidatePath('/settings');
    revalidatePath('/profile');

    return typeof (data as any).emailNotifications === 'boolean' ? (data as any).emailNotifications : null;
}

export async function getPushNotificationPreference() {
    const session = await auth();
    if (!session?.user?.email) return null;

    const { data: user, error } = await supabase
        .from('User')
        .select('pushNotifications')
        .eq('email', session.user.email)
        .single();

    if (error || !user) return null;
    return typeof (user as any).pushNotifications === 'boolean' ? (user as any).pushNotifications : null;
}

export async function updatePushNotificationPreference(enabled: boolean) {
    const session = await auth();
    if (!session?.user?.email) throw new Error('Not authenticated');

    const { data, error } = await supabase
        .from('User')
        .update({ pushNotifications: enabled, updatedAt: new Date().toISOString() })
        .eq('email', session.user.email)
        .select()
        .single();

    if (error) {
        if (error.code === '42P01' || error.message?.includes('pushNotifications')) {
            revalidatePath('/settings');
            revalidatePath('/profile');
            return null;
        }
        console.error('[UPDATE_PUSH_PREF_ERROR]', error);
        throw new Error(error.message || 'Failed to update push notification preference');
    }

    revalidatePath('/settings');
    revalidatePath('/profile');

    return typeof (data as any).pushNotifications === 'boolean' ? (data as any).pushNotifications : null;
}

export async function updateCurrentUserProfile(updates: {
  name?: string;
  jobTitle?: string;
  image?: string;
}) {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Not authenticated");
  }

  const updatePayload: Record<string, string> = {
    updatedAt: new Date().toISOString(),
  };

  if (updates.name !== undefined) {
    updatePayload.name = updates.name;
  }

  if (updates.jobTitle !== undefined) {
    updatePayload.jobTitle = updates.jobTitle;
  }

  if (updates.image !== undefined) {
    updatePayload.image = updates.image;
  }

  const { data: user, error } = await supabase
    .from("User")
    .update(updatePayload)
    .eq("email", session.user.email)
    .select()
    .single();

  if (error) {
    console.error("[UPDATE_CURRENT_USER_PROFILE_ERROR]", error);
    throw new Error(error.message);
  }

  if (!user) {
    throw new Error("User was not found after update");
  }

  revalidatePath("/profile");
  revalidatePath("/settings");

  return {
    success: true,
    user: {
      id: user.id,
      email: user.email || "",
      name: user.name || "",
      role: user.role as "admin" | "user",
      category: (user.category as string) || "Public",
      jobTitle: user.jobTitle || "",
      avatar:
        user.image ||
        `https://api.dicebear.com/8.x/avataaars/svg?seed=${user.email}`,
      createdAt: new Date(user.createdAt).toISOString(),
    },
  };
}

/**
 * Search users for @mention autocomplete.
 * Efficient query limited to top matches, filtering by name or email.
 */
export async function searchUsersForMention(query: string, limit = 8) {
    try {
        const session = await auth();
        const actorEmail = session?.user?.email;
        const { data: actor } = actorEmail
            ? await supabase.from("User").select("id").eq("email", actorEmail).single()
            : { data: null };
        let q = supabase
            .from('User')
            .select(`
                id, name, email, image, role, category, jobTitle,
                privacy:user_privacy_settings(who_can_mention, search_visibility, email_visibility)
            `);

        const trimmed = (query || "").trim();
        if (trimmed) {
            // Case-insensitive search on name or email
            q = q.or(`name.ilike.%${trimmed}%,email.ilike.%${trimmed}%`);
        }

        const { data: users, error } = await q
            .order('name', { ascending: true })
            .limit(limit * 2); // Fetch extra to account for privacy filtering

        if (error) {
            console.error('[SEARCH_USERS_FOR_MENTION_ERROR]', error);
            return [];
        }

        const eligible = await Promise.all((users || []).map(async (u) => ({
            user: u,
            allowed: privAllowsMention(u, actor?.id) && await canMention(u.id, actor?.id || ""),
        })));
        return eligible
            .filter(({ allowed }) => allowed)
            .map(({ user: u }) => u)
            .filter(u => {
                const priv = Array.isArray(u.privacy) ? u.privacy[0] : u.privacy;
                if (priv?.search_visibility === false) return false;
                return true;
            })
            .slice(0, limit)
            .map(u => {
                const priv = Array.isArray(u.privacy) ? u.privacy[0] : u.privacy;
                const emailHidden = priv?.email_visibility === 'none';
                return {
                    id: u.id,
                    name: u.name || "",
                    email: emailHidden ? "" : (u.email || ""),
                    avatar: u.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.email || u.id}`,
                    jobTitle: u.jobTitle || "",
                    role: u.role || "user",
                    category: (u.category as string) || "Public"
                };
            });
    } catch (err) {
        console.error('[SEARCH_USERS_FOR_MENTION_CATCH]', err);
        return [];
    }
}

function privAllowsMention(user: any, actorId?: string) {
    const priv = Array.isArray(user.privacy) ? user.privacy[0] : user.privacy;
    return Boolean(actorId) && priv?.who_can_mention !== "none";
}
