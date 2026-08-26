import { NextResponse } from "next/server";
import { getEmployeeLeaves } from "@/lib/orangehrm";

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
            // Return full leaves list (no server-side pagination)
                const data = await getEmployeeLeaves();
        return NextResponse.json(data);
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown error";

        return NextResponse.json({ error: message }, { status: 500 });
    }
}