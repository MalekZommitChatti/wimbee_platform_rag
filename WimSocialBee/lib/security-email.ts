import { sendEmail } from "@/lib/email";
import { supabase } from "@/lib/supabase";
import { getUserSecuritySettingsRow } from "@/lib/security";

export type SecurityAlertType = "security_alert" | "new_login" | "password_change";

export async function sendCriticalTwoFactorEmail(userEmail: string, code: string) {
    await sendEmail({
        to: userEmail,
        subject: "Your Wimbee verification code",
        text: `Your Wimbee verification code is ${code}. This code expires in 10 minutes. Do not share it with anyone.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
                <h2 style="margin: 0 0 12px; color: #111827;">Your Wimbee verification code</h2>
                <p style="margin: 0 0 18px; color: #374151;">Use the code below to complete your sign-in or 2FA setup.</p>
                <div style="display: inline-block; padding: 18px 24px; border-radius: 10px; background: #f3f4f6; font-size: 30px; letter-spacing: 0.35rem; font-weight: 700; color: #111827;">${code}</div>
                <p style="margin-top: 18px; color: #4b5563;">This code expires in 10 minutes and can only be used once.</p>
            </div>
        `,
    });
}

export async function sendOptionalSecurityEmail({
    userId,
    type,
    subject,
    text,
    html,
}: {
    userId: string;
    type: SecurityAlertType;
    subject: string;
    text: string;
    html?: string;
}) {
    const { data: user, error: userError } = await supabase
        .from("User")
        .select("email, emailNotifications")
        .eq("id", userId)
        .single();

    if (userError || !user?.email) {
        console.error("[SECURITY EMAIL] skipped: recipient lookup failed", {
            userId,
            type,
            error: userError?.message ?? "recipient email unavailable",
        });
        return false;
    }

    if (typeof user.emailNotifications === "boolean" && !user.emailNotifications) {
        console.warn("[SECURITY EMAIL] skipped: user email notifications disabled", { userId, type });
        return false;
    }

    const settings = await getUserSecuritySettingsRow(userId);
    if (type !== "password_change" && !(settings.security_email_alerts ?? true)) {
        console.warn("[SECURITY EMAIL] skipped: security alerts disabled", { userId, type });
        return false;
    }

    const { data: emailSettings } = await supabase
        .from("user_email_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

    if (type === "new_login") {
        if (!(settings.new_login_alerts ?? true)) {
            return false;
        }
        if (!(emailSettings?.notify_new_login ?? true)) {
            return false;
        }
    }

    if (type === "password_change") {
        if (!(settings.password_change_alerts ?? true)) {
            console.warn("[SECURITY EMAIL] skipped: password change alerts disabled", { userId });
            return false;
        }
    }

    if (type === "security_alert" && !(emailSettings?.notify_security_alerts ?? true)) {
        return false;
    }

    try {
        const result = await sendEmail({ to: user.email, subject, text, html });
        console.info("[SECURITY EMAIL] sent", {
            userId,
            type,
            messageId: typeof result?.messageId === "string" ? result.messageId : null,
            accepted: Array.isArray(result?.accepted) ? result.accepted.length : null,
        });
    } catch (error) {
        console.error("[SECURITY EMAIL] delivery failed", {
            userId,
            type,
            error: error instanceof Error ? error.message : String(error),
        });
        throw error;
    }
    return true;
}
