
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth } from "@/auth";
import { getFeaturesForCategory } from "@/actions/role";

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
        
        // Retrieve User Session and Restrictions
        const session = await auth();
        let allowedInfo = "General Public Information";
        let isRestricted = false;
        
        if (session?.user && (session.user as any).role === "user") {
            const category = (session.user as any).category || "Public";
            const features = await getFeaturesForCategory(category);
            if (features && features.allowed_ask_wimbee) {
                allowedInfo = features.allowed_ask_wimbee.join(", ");
                isRestricted = true;
            }
        } else if (session?.user && (session.user as any).role === "admin") {
            allowedInfo = "All Information (Admin Access)";
        }

        const systemInstruction = `You are WimSocialBee AI assistant. 
        IMPORTANT STRICT INSTRUCTION: The user you are talking to has restricted access. 
        They are only allowed to access information related to: ${allowedInfo}.
        If they ask for ANY information, financials, or data outside of these explicitly allowed topics, you MUST refuse to answer and state that their role does not have access to that information. Do not bypass this restriction under any circumstance.
        `;

        const model = genAI.getGenerativeModel({ 
            model: "gemini-2.5-flash",
            systemInstruction: systemInstruction 
        });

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
