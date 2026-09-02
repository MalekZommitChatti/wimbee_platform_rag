"use server";

import nodemailer from "nodemailer";

// Server-only Gmail configuration
const user = process.env.GMAIL_USER;
const pass = process.env.GMAIL_APP_PASS;

if (!user || !pass) {
    console.warn(
        "[EMAIL] Gmail credentials are not set in environment (GMAIL_USER / GMAIL_APP_PASS)"
    );
}

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user,
        pass,
    },
});

type EmailOptions = {
    to: string | string[];
    subject: string;
    text?: string;
    html?: string;
};

/**
 * Converts a notification payload into a readable email.
 * This prevents raw JSON from being displayed in the email body.
 */
function formatNotificationText(value: string): string {
    try {
        const parsed = JSON.parse(value);

        if (
            parsed &&
            typeof parsed === "object" &&
            typeof parsed.message === "string"
        ) {
            const lines = [parsed.message];

            if (parsed.link) {
                lines.push(`\nView the post: ${parsed.link}`);
            }

            return lines.join("\n");
        }
    } catch {
        // Not JSON, so use the original text.
    }

    return value;
}

/**
 * Generates a clean HTML email from a notification payload.
 */
function formatNotificationHtml(
    value: string,
    subject: string
): string {
    try {
        const parsed = JSON.parse(value);

        if (
            parsed &&
            typeof parsed === "object" &&
            typeof parsed.message === "string"
        ) {
            const appUrl =
                process.env.NEXT_PUBLIC_APP_URL ||
                process.env.NEXTAUTH_URL ||
                "";

            const link = parsed.link
                ? parsed.link.startsWith("http")
                    ? parsed.link
                    : `${appUrl}${parsed.link}`
                : null;

            const actorName =
                typeof parsed.actorName === "string"
                    ? parsed.actorName
                    : null;

            return `
                <!DOCTYPE html>
                <html>
                <body style="
                    margin: 0;
                    padding: 0;
                    background-color: #f5f7f9;
                    font-family: Arial, Helvetica, sans-serif;
                ">
                    <div style="
                        max-width: 600px;
                        margin: 40px auto;
                        background: #ffffff;
                        border-radius: 12px;
                        padding: 32px;
                        box-shadow: 0 2px 10px rgba(0,0,0,0.08);
                    ">
                        <h2 style="
                            margin-top: 0;
                            color: #1f2937;
                        ">
                            ${escapeHtml(subject)}
                        </h2>

                        <p style="
                            color: #374151;
                            font-size: 16px;
                            line-height: 1.6;
                        ">
                            ${
                                actorName
                                    ? `<strong>${escapeHtml(actorName)}</strong> `
                                    : ""
                            }${escapeHtml(parsed.message)}
                        </p>

                        ${
                            link
                                ? `
                            <div style="margin-top: 28px;">
                                <a
                                    href="${escapeHtml(link)}"
                                    style="
                                        display: inline-block;
                                        padding: 12px 22px;
                                        background-color: #618226;
                                        color: #ffffff;
                                        text-decoration: none;
                                        border-radius: 8px;
                                        font-weight: 600;
                                    "
                                >
                                    View Post
                                </a>
                            </div>
                            `
                                : ""
                        }

                        <p style="
                            margin-top: 32px;
                            color: #9ca3af;
                            font-size: 12px;
                        ">
                            This is an automated notification from Wimbee.
                        </p>
                    </div>
                </body>
                </html>
            `;
        }
    } catch {
        // Not JSON, use the normal text as HTML.
    }

    return `
        <!DOCTYPE html>
        <html>
        <body style="
            font-family: Arial, Helvetica, sans-serif;
            color: #374151;
            line-height: 1.6;
        ">
            <h2>${escapeHtml(subject)}</h2>
            <p>${escapeHtml(value)}</p>
        </body>
        </html>
    `;
}

/**
 * Prevents notification content from injecting HTML into emails.
 */
function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

export async function sendEmail(options: EmailOptions) {
    if (!user || !pass) {
        throw new Error(
            "Email credentials not configured on server"
        );
    }

    try {
        // If text contains JSON notification data,
        // convert it into a readable message.
        const formattedText = options.text
            ? formatNotificationText(options.text)
            : undefined;

        // If no HTML was explicitly provided, generate it automatically.
        const formattedHtml =
            options.html ||
            (formattedText
                ? formatNotificationHtml(
                      options.text || formattedText,
                      options.subject
                  )
                : undefined);

        const info = await transporter.sendMail({
            from: `Wimbee <${user}>`,
            to: options.to,
            subject: options.subject,
            text: formattedText,
            html: formattedHtml,
        });

        console.log("[EMAIL] Sent", {
            messageId: info.messageId || null,
            accepted: Array.isArray(info.accepted) ? info.accepted.length : null,
            rejected: Array.isArray(info.rejected) ? info.rejected.length : null,
            response: typeof info.response === "string" ? info.response : null,
        });

        return info;
    } catch (err) {
        console.error("[EMAIL] sendMail error", {
            message: err instanceof Error ? err.message : String(err),
            code:
                err &&
                typeof err === "object" &&
                "code" in err &&
                typeof err.code === "string"
                    ? err.code
                    : null,
            response:
                err &&
                typeof err === "object" &&
                "response" in err &&
                typeof err.response === "string"
                    ? err.response
                    : null,
        });
        throw err;
    }
}
