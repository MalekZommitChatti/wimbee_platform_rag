import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { issueTwoFactorChallengeForUser } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: user } = await (await import("@/lib/supabase")).supabase
        .from("User")
        .select("id")
        .eq("email", session.user.email)
        .single();

    if (!user?.id) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await issueTwoFactorChallengeForUser(user.id);
    return NextResponse.json({ success: true });
}
