import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * GET /api/ai/buckets
 *
 * Returns the list of storage buckets the authenticated user is allowed to
 * upload documents into.  Proxies to the Python RAG backend's
 * POST /api/user_buckets endpoint, which resolves RBAC via the roles table.
 *
 * Response shape:
 *   { buckets: [{ bucket_name: string, collection: string, display_name: string }] }
 */
export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const userId =
            (session.user as any).email ??
            (session.user as any).id ??
            "";

        const response = await fetch("http://localhost:5001/api/user_buckets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: userId }),
        });

        const data = await response.json();

        if (!response.ok) {
            return NextResponse.json(
                { error: data.error ?? "Failed to fetch buckets" },
                { status: response.status }
            );
        }

        return NextResponse.json(data);
    } catch (error: any) {
        console.error("[BUCKETS ROUTE] Error:", error);
        return NextResponse.json(
            { error: "Bucket service unavailable", details: error.message },
            { status: 500 }
        );
    }
}
