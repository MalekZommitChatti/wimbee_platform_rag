import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const MAX_FILE_SIZE_MB    = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ALLOWED_EXTENSIONS  = [".pdf", ".xlsx", ".xls", ".csv"] as const;

export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await req.formData();
        const file = formData.get("file");
        const bucketName = formData.get("bucket_name");

        if (!file || !(file instanceof File)) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        if (!bucketName || typeof bucketName !== "string" || !bucketName.trim()) {
            return NextResponse.json({ error: "bucket_name is required" }, { status: 400 });
        }

        const ext = "." + file.name.toLowerCase().split(".").pop();
        if (!ALLOWED_EXTENSIONS.includes(ext as any)) {
            return NextResponse.json(
                { error: "Unsupported format. Accepted: PDF, Excel (.xlsx / .xls), CSV" },
                { status: 400 }
            );
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            return NextResponse.json(
                { error: `File too large. Maximum size is ${MAX_FILE_SIZE_MB} MB.` },
                { status: 413 }
            );
        }

        // Forward to Flask backend with authenticated user's identity and chosen bucket
        const backendForm = new FormData();
        backendForm.append("file", file);
        backendForm.append("user_id", session.user.email ?? session.user.id ?? "");
        backendForm.append("bucket_name", bucketName.trim());

        const response = await fetch("http://localhost:5001/api/upload_document", {
            method: "POST",
            body: backendForm,
            signal: req.signal,  // propagate browser abort → cancels indexing pipeline
        });

        const result = await response.json();

        if (!response.ok) {
            return NextResponse.json(
                { error: result.error ?? "Upload failed" },
                { status: response.status }
            );
        }

        return NextResponse.json(result);

    } catch (error: any) {
        console.error("[UPLOAD ROUTE] Error:", error);
        return NextResponse.json(
            { error: "Upload service unavailable", details: error.message },
            { status: 500 }
        );
    }
}
