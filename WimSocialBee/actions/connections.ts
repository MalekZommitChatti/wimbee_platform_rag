"use server";

import { auth } from "@/auth";
import { supabase } from "@/lib/supabase";
import { getPrivacySettingsRow } from "@/lib/privacy";

async function currentUserId() {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Not authenticated");
    const { data, error } = await supabase.from("User").select("id").eq("email", session.user.email).single();
    if (error || !data) throw new Error("User not found");
    return data.id; 
}

export async function requestConnection(receiverId: string) {
    const requesterId = await currentUserId();
    if (requesterId === receiverId) throw new Error("Cannot connect to yourself");
    const privacy = await getPrivacySettingsRow(receiverId);
    if (privacy.who_can_connect === "none") throw new Error("This user does not accept connection requests");

    const { data: existing } = await supabase
        .from("connections")
        .select("id,status")
        .or(`and(requester_id.eq.${requesterId},receiver_id.eq.${receiverId}),and(requester_id.eq.${receiverId},receiver_id.eq.${requesterId})`)
        .limit(1)
        .maybeSingle();
    if (existing) throw new Error("A connection request already exists");

    const { error } = await supabase.from("connections").insert({
        requester_id: requesterId,
        receiver_id: receiverId,
        status: "pending",
    });
    if (error) throw new Error(error.message);
    return { success: true };
}

export async function acceptConnection(connectionId: string) {
    const userId = await currentUserId();
    const { error } = await supabase.from("connections").update({ status: "accepted" }).eq("id", connectionId).eq("receiver_id", userId);
    if (error) throw new Error(error.message);
    return { success: true };
}

export async function rejectConnection(connectionId: string) {
    const userId = await currentUserId();
    const { error } = await supabase.from("connections").update({ status: "rejected" }).eq("id", connectionId).eq("receiver_id", userId);
    if (error) throw new Error(error.message);
    return { success: true };
}
