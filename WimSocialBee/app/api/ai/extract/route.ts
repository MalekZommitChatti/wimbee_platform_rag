import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

/**
 * POST /api/ai/extract
 *
 * Extracts raw text from a user-uploaded PDF and returns it.
 * The text is NOT indexed into ChromaDB — it is used as one-shot context
 * for a single query (inline attachment feature).
 *
 * Response: { text: string, pages: number, chars: number }
 */
export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await req.formData();
        const file = formData.get("file");

        if (!file || !(file instanceof File)) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        if (!file.name.toLowerCase().endsWith(".pdf")) {
            return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 });
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            return NextResponse.json(
                { error: `File too large. Maximum size is ${MAX_FILE_SIZE_MB} MB.` },
                { status: 413 }
            );
        }

        const backendForm = new FormData();
        backendForm.append("file", file);

        const response = await fetch("http://localhost:5001/api/extract_document_text", {
            method: "POST",
            body: backendForm,
        });

        const result = await response.json();

        if (!response.ok) {
            return NextResponse.json(
                { error: result.error ?? "Extraction failed" },
                { status: response.status }
            );
        }

        return NextResponse.json(result);

    } catch (error: any) {
        console.error("[EXTRACT ROUTE] Error:", error);
        return NextResponse.json(
            { error: "Extraction service unavailable", details: error.message },
            { status: 500 }
        );
    }
}
