
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: NextRequest) {
    try {
        const { message } = await req.json();

        if (!message) {
            return NextResponse.json(
                { error: "Message is required" },
                { status: 400 }
            );
        }

        const apiKey = process.env.GEMINI_API_KEY;

        console.log("API Key present:", !!apiKey);

        if (!apiKey) {
            console.error("Gemini API key is not configured");
            return NextResponse.json(
                { error: "Gemini API key is not configured" },
                { status: 500 }
            );
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        // Use gemini-pro for text generation
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        console.log("Generating content for message:", message);
        const result = await model.generateContent(message);
        const response = await result.response;
        const text = response.text();
        console.log("Generation successful");

        return NextResponse.json({ response: text });
    } catch (error: any) {
        console.error("Error generating content:", error);
        // Log the full error details
        if (error.response) {
            console.error("Error response:", JSON.stringify(error.response, null, 2));
        }
        return NextResponse.json(
            { error: "Failed to generate content", details: error.message },
            { status: 500 }
        );
    }
}
