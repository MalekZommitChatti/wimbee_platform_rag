import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getFeaturesForCategory } from "@/actions/role";
import { getChatHistory, saveChatMessage } from "@/actions/chat";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    try {
        const { message, sessionId } = await req.json();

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
        const history = sessionId ? await getChatHistory(sessionId, 10) : []; 
        const formattedHistory = history.map((msg: any) => ({
            role: (msg.role === "model" || msg.role === "assistant") ? "assistant" : "user",
            content: msg.content
        }));

        console.log(`[ROUTE.TS] Connecting to RAG microservice for user: ${session?.user?.id}`);

        // 3. Forward the query to the Python RAG Backend with stream=true
        const ragResponse = await fetch("http://localhost:5001/api/chat?stream=true", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: message,
                allowed_collections: allowed_collections,
                history: formattedHistory,
                user_id: session?.user?.email,
                session_id: sessionId,
            }),
            signal: req.signal,  // propagate browser abort → closes Python connection immediately
        });

        if (!ragResponse.ok) {
            throw new Error(`RAG Backend failure (HTTP ${ragResponse.status})`);
        }

        // 4. Create a TransformStream to forward the NDJSON, and accumulate the text to save it
        const { readable, writable } = new TransformStream();
        const writer = writable.getWriter();

        (async () => {
            if (!ragResponse.body) {
                await writer.close();
                return;
            }
            const reader = ragResponse.body.getReader();
            const decoder = new TextDecoder();
            let fullAnswer = "";
            let streamSources: any[] = [];
            let buffer = "";

            // When the browser cancels (Stop button), immediately stop reading from Python.
            const onAbort = () => reader.cancel().catch(() => {});
            req.signal.addEventListener("abort", onAbort, { once: true });

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) {
                        // 5. Persistence: save only if the stream completed normally (not aborted)
                        if (!req.signal.aborted && sessionId) {
                            await saveChatMessage(sessionId, "user", message).catch((err: any) => console.error("Save Error (User):", err));
                            await saveChatMessage(sessionId, "assistant", fullAnswer, streamSources).catch((err: any) => console.error("Save Error (AI):", err));
                        }
                        await writer.close();
                        break;
                    }

                    // Decode for accumulation
                    const chunkText = decoder.decode(value, { stream: true });
                    buffer += chunkText;

                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';

                    for (const line of lines) {
                        if (line.trim() === '') continue;
                        try {
                            const data = JSON.parse(line);
                            if (data.type === "metadata" && Array.isArray(data.sources)) {
                                streamSources = data.sources;
                            } else if (data.type === "chunk" && data.text) {
                                fullAnswer += data.text;
                            }
                        } catch(e) {
                            console.error("[ROUTE.TS] Failed to parse line from Python RAG:", line);
                        }
                    }

                    // Forward raw bytes directly to client immediately
                    await writer.write(value);
                }
            } catch (error) {
                console.error("Stream processing error:", error);
                await writer.abort(error);
            } finally {
                req.signal.removeEventListener("abort", onAbort);
            }
        })();

        return new Response(readable, {
            headers: {
                "Content-Type": "application/x-ndjson",
                "Cache-Control": "no-cache, no-transform",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            }
        });

    } catch (error: any) {
        console.error("Critical AI Route Error:", error);
        return NextResponse.json(
            { error: "RAG Service Unavailable", details: error.message },
            { status: 500 }
        );
    }
}
