import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST() {
    const session = await auth();
    if (!session?.user?.email) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { data: user, error: userError } = await supabase
        .from("User")
        .select("id")
        .eq("email", session.user.email)
        .single();
    if (userError || !user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { error } = await supabase
        .from("User")
        .update({ lastActiveAt: new Date().toISOString() })
        .eq("id", user.id);
    if (error) {
        console.error("[PRESENCE_HEARTBEAT_ERROR]", { userId: user.id, error: error.message });
        return NextResponse.json({ error: "Unable to update presence" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
}
