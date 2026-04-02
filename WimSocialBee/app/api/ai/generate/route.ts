import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getFeaturesForCategory } from "@/actions/role";
import { getChatHistory, saveChatMessage } from "@/actions/chat";

export async function POST(req: NextRequest) {
    try {
        const { message } = await req.json();

        if (!message) {
            return NextResponse.json(
                { error: "Message is required" },
                { status: 400 }
            );
        }

        const session = await auth();
        
        // 1. Determine which collections (roles) this user can access
        let allowed_collections = ["public"];
        if (session?.user && (session.user as any).role === "user") {
            const category = (session.user as any).category || "Public";
            const features = await getFeaturesForCategory(category);
            if (features && features.allowed_ask_wimbee && features.allowed_ask_wimbee.length > 0) {
                allowed_collections = features.allowed_ask_wimbee;
            }
        } else if (session?.user && (session.user as any).role === "admin") {
            allowed_collections = ["public", "rh", "operation", "financial"];
        }

        // 2. Fetch recent chat history from DB for RAG memory
        const history = await getChatHistory(10); 
        const formattedHistory = history.map(msg => ({
            role: msg.role === "model" ? "assistant" : "user",
            content: msg.content
        }));

        console.log(`[ROUTE.TS] Connecting to RAG microservice for user: ${session?.user?.id}`);

        // 3. Forward the query to the Python RAG Backend
        const ragResponse = await fetch("http://localhost:5001/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: message,
                allowed_collections: allowed_collections,
                history: formattedHistory
            }),
        });

        if (!ragResponse.ok) {
            throw new Error(`RAG Backend failure (HTTP ${ragResponse.status})`);
        }

        const result = await ragResponse.json();

        // 4. Persistence: Always save the chat history on our end
        await saveChatMessage("user", message).catch(err => console.error("Save Error (User):", err));
        await saveChatMessage("model", result.answer).catch(err => console.error("Save Error (AI):", err));

        // 5. Return JSON to front-end (including the sources found)
        return NextResponse.json({ 
            response: result.answer,
            sources: result.sources || []
        });

    } catch (error: any) {
        console.error("Critical AI Route Error:", error);
        return NextResponse.json(
            { error: "RAG Service Unavailable", details: error.message },
            { status: 500 }
        );
    }
}
