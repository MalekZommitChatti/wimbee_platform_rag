import { supabase } from "@/lib/supabase";

export type Visibility = "public" | "connections" | "none";
export type PrivacySettingsRow = {
    profile_visibility?: Visibility | null;
    post_visibility?: Visibility | null;
    email_visibility?: Visibility | null;
    phone_visibility?: Visibility | null;
    connections_visibility?: Visibility | null;
    who_can_mention?: "everyone" | "connections" | "none" | null;
    who_can_connect?: "everyone" | "none" | null;
    show_online_status?: boolean | null;
    show_last_active?: boolean | null;
    search_visibility?: boolean | null;
};

export async function areAcceptedConnections(userA: string, userB: string) {
    if (userA === userB) return true;
    const { data, error } = await supabase
        .from("connections")
        .select("id")
        .eq("status", "accepted")
        .or(`and(requester_id.eq.${userA},receiver_id.eq.${userB}),and(requester_id.eq.${userB},receiver_id.eq.${userA})`)
        .limit(1);
    if (error) throw new Error(error.message);
    return Boolean(data?.length);
}

export async function getPrivacySettingsRow(userId: string): Promise<PrivacySettingsRow> {
    const { data, error } = await supabase
        .from("user_privacy_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
    if (error) throw new Error(error.message);
    return data || {};
}

export async function canViewVisibility(
    ownerId: string,
    viewerId: string | null | undefined,
    visibility: Visibility | null | undefined,
) {
    if (viewerId === ownerId) return true;
    if (!viewerId || visibility === "none") return false;
    if (visibility === "connections") return areAcceptedConnections(ownerId, viewerId);
    return true;
}

export async function canMention(ownerId: string, actorId: string) {
    const privacy = await getPrivacySettingsRow(ownerId);
    if (privacy.who_can_mention === "none") return false;
    if (privacy.who_can_mention === "connections") {
        return areAcceptedConnections(ownerId, actorId);
    }
    return true;
}

export function formatLastActive(value: string | null | undefined) {
    if (!value) return null;
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return null;
    if (timestamp > Date.now()) return null;
    const elapsed = Date.now() - timestamp;
    const minutes = Math.floor(elapsed / 60000);
    if (minutes < 1) return "Active now";
    if (minutes < 60) return `Active ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Active ${hours} hour${hours === 1 ? "" : "s"} ago`;
    const days = Math.floor(hours / 24);
    return `Active ${days} day${days === 1 ? "" : "s"} ago`;
}

export function calculatePresence(
    lastActiveAt: string | null | undefined,
    privacy: Pick<PrivacySettingsRow, "show_online_status" | "show_last_active"> | null | undefined,
) {
    const timestamp = lastActiveAt ? new Date(lastActiveAt).getTime() : NaN;
    const isRecent = Number.isFinite(timestamp) &&
        timestamp <= Date.now() &&
        Date.now() - timestamp < 5 * 60 * 1000;
    return {
        isOnline: privacy?.show_online_status !== false && isRecent,
        lastActive: privacy?.show_last_active !== false ? formatLastActive(lastActiveAt) : null,
    };
}
