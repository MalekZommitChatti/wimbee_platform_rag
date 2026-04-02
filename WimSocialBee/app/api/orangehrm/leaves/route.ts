import { NextResponse } from "next/server";
import { getEmployeeLeaves } from "@/lib/orangehrm";

export async function GET() {
    try {
        const data = await getEmployeeLeaves();
        return NextResponse.json(data);
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Unknown error";

        return NextResponse.json({ error: message }, { status: 500 });
    }
}