import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * GET /api/ai/document?filename=xxx&folder=yyy
 *
 * Returns a short-lived Supabase signed URL for the requested document so the
 * user can open it directly from a source chip in the chat UI.
 *
 * RBAC is enforced on the Flask side — the user must have access to the bucket.
 */
export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const filename = searchParams.get("filename") ?? "";
        const folder   = searchParams.get("folder")   ?? "";

        if (!filename || !folder) {
            return NextResponse.json(
                { error: "filename and folder are required" },
                { status: 400 }
            );
        }

        const userId = (session.user as any).email ?? (session.user as any).id ?? "";

        const flaskUrl =
            `http://localhost:5001/api/document_url` +
            `?filename=${encodeURIComponent(filename)}` +
            `&bucket=${encodeURIComponent(folder)}` +
            `&user_id=${encodeURIComponent(userId)}`;

        const response = await fetch(flaskUrl);
        const data     = await response.json();

        if (!response.ok) {
            return NextResponse.json(
                { error: data.error ?? "Could not generate document URL" },
                { status: response.status }
            );
        }

        return NextResponse.json(data);

    } catch (error: any) {
        console.error("[DOCUMENT ROUTE] Error:", error);
        return NextResponse.json(
            { error: "Document service unavailable", details: error.message },
            { status: 500 }
        );
    }
}
