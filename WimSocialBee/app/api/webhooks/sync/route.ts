import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    // 1. Verify the request comes from Supabase using a secret token
    const authHeader = req.headers.get("Authorization");
    
    // Using a strong fallback if env var is not set, but it should be set in production
    const expectedToken = `Bearer ${process.env.WEBHOOK_SECRET || 'wimbee-secure-webhook-token-2026'}`;
    
    if (authHeader !== expectedToken) {
        console.warn("[WEBHOOK] Unauthorized sync attempt blocked.");
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("[WEBHOOK] Authorized sync request received. Triggering RAG backend...");

    try {
        // 2. Call the Python RAG backend to trigger the sync
        // Using localhost for local development. In production, this should be the internal URL of the Python service.
        const ragResponse = await fetch("http://localhost:5001/api/sync", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            }
        });

        if (!ragResponse.ok) {
            const errorText = await ragResponse.text();
            throw new Error(`RAG Backend failed to sync: ${ragResponse.status} ${errorText}`);
        }

        const data = await ragResponse.json();
        console.log("[WEBHOOK] Sync completed successfully:", data);

        return NextResponse.json({ 
            message: "Sync triggered successfully",
            details: data 
        });
    } catch (error: any) {
        console.error("[WEBHOOK] Sync Error:", error);
        return NextResponse.json({ error: "Sync failed", details: error.message }, { status: 500 });
    }
}
