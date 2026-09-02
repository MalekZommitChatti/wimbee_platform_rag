import { supabase } from "@/lib/supabase";

export const TWO_FACTOR_CODE_TTL_MS = 10 * 60 * 1000;
export const TWO_FACTOR_RESEND_WINDOW_MS = 60 * 1000;
export const TWO_FACTOR_MAX_ATTEMPTS = 5;

export async function getUserSecuritySettingsRow(userId: string) {
    const { data, error } = await supabase
        .from("user_security_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

    if (error && error.code !== "PGRST116") {
        throw new Error(error.message);
    }

    if (!data) {
        const { data: created, error: createError } = await supabase
            .from("user_security_settings")
            .insert({
                user_id: userId,
                two_factor_enabled: false,
                security_email_alerts: true,
                new_login_alerts: true,
                password_change_alerts: true,
                updated_at: new Date().toISOString(),
            })
            .select()
            .single();

        if (createError) {
            throw new Error(createError.message);
        }

        return created;
    }

    return data;
}

export async function createTwoFactorCode() {
    const randomValue = crypto.getRandomValues(new Uint32Array(1))[0] % 900000;
    return (randomValue + 100000).toString().padStart(6, "0");
}

export async function hashTwoFactorCode(code: string) {
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "wimbee-local-secret";
    const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(`${secret}:${code}`),
    );
    return Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

export async function issueTwoFactorChallengeForUser(userId: string) {
    const { data: user, error: userError } = await supabase
        .from("User")
        .select("id, email")
        .eq("id", userId)
        .single();

    if (userError || !user?.email) {
        throw new Error("User not found");
    }

    const settings = await getUserSecuritySettingsRow(userId);
    const now = new Date();

    if (settings.two_factor_lock_until && new Date(settings.two_factor_lock_until).getTime() > now.getTime()) {
        throw new Error("Too many verification attempts. Please try again in a few minutes.");
    }

    const lastSentAt = settings.two_factor_last_sent_at ? new Date(settings.two_factor_last_sent_at) : null;
    if (lastSentAt && now.getTime() - lastSentAt.getTime() < TWO_FACTOR_RESEND_WINDOW_MS) {
        const remainingSeconds = Math.ceil((TWO_FACTOR_RESEND_WINDOW_MS - (now.getTime() - lastSentAt.getTime())) / 1000);
        throw new Error(`Please wait ${remainingSeconds} seconds before requesting a new code.`);
    }

    const code = await createTwoFactorCode();
    const expiresAt = new Date(now.getTime() + TWO_FACTOR_CODE_TTL_MS).toISOString();
    const hashedCode = await hashTwoFactorCode(code);

    const { error } = await supabase
        .from("user_security_settings")
        .update({
            two_factor_code_hash: hashedCode,
            two_factor_code_expires_at: expiresAt,
            two_factor_attempt_count: 0,
            two_factor_lock_until: null,
            two_factor_last_sent_at: now.toISOString(),
            updated_at: now.toISOString(),
        })
        .eq("user_id", userId);

    if (error) {
        throw new Error(error.message);
    }

    const { sendCriticalTwoFactorEmail } = await import("@/lib/security-email");
    await sendCriticalTwoFactorEmail(user.email, code);

    return { expiresAt };
}

export async function verifyTwoFactorChallengeForUser(userId: string, candidateCode: string) {
    const settings = await getUserSecuritySettingsRow(userId);
    const now = new Date();

    if (!candidateCode || candidateCode.trim().length !== 6 || !/^\d{6}$/.test(candidateCode.trim())) {
        return { ok: false, reason: "invalid-format" };
    }

    if (settings.two_factor_lock_until && new Date(settings.two_factor_lock_until).getTime() > now.getTime()) {
        return { ok: false, reason: "rate-limited" };
    }

    const expiresAt = settings.two_factor_code_expires_at ? new Date(settings.two_factor_code_expires_at) : null;
    if (!settings.two_factor_code_hash || !expiresAt || expiresAt.getTime() < now.getTime()) {
        await supabase
            .from("user_security_settings")
            .update({
                two_factor_code_hash: null,
                two_factor_code_expires_at: null,
                two_factor_attempt_count: 0,
                two_factor_lock_until: null,
                updated_at: now.toISOString(),
            })
            .eq("user_id", userId);
        return { ok: false, reason: "expired" };
    }

    const attempts = Number(settings.two_factor_attempt_count || 0) + 1;
    const candidateHash = await hashTwoFactorCode(candidateCode.trim());
    const isMatch = candidateHash === settings.two_factor_code_hash;

    if (isMatch) {
        const { error } = await supabase
            .from("user_security_settings")
            .update({
                two_factor_code_hash: null,
                two_factor_code_expires_at: null,
                two_factor_attempt_count: 0,
                two_factor_lock_until: null,
                updated_at: now.toISOString(),
            })
            .eq("user_id", userId);

        if (error) {
            throw new Error(error.message);
        }

        return { ok: true };
    }

    const rateLimitedUntil = attempts >= TWO_FACTOR_MAX_ATTEMPTS
        ? new Date(now.getTime() + 5 * 60 * 1000).toISOString()
        : null;

    const { error } = await supabase
        .from("user_security_settings")
        .update({
            two_factor_attempt_count: attempts,
            two_factor_lock_until: rateLimitedUntil,
            updated_at: now.toISOString(),
        })
        .eq("user_id", userId);

    if (error) {
        throw new Error(error.message);
    }

    return {
        ok: false,
        reason: attempts >= TWO_FACTOR_MAX_ATTEMPTS ? "rate-limited" : "incorrect-code",
    };
}

export async function enableUserTwoFactor(userId: string) {
    const { error } = await supabase
        .from("user_security_settings")
        .update({
            two_factor_enabled: true,
            two_factor_code_hash: null,
            two_factor_code_expires_at: null,
            two_factor_attempt_count: 0,
            two_factor_lock_until: null,
            two_factor_last_sent_at: null,
            updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId);

    if (error) {
        throw new Error(error.message);
    }

    return { enabled: true };
}

export async function disableUserTwoFactor(userId: string) {
    const { error } = await supabase
        .from("user_security_settings")
        .update({
            two_factor_enabled: false,
            two_factor_code_hash: null,
            two_factor_code_expires_at: null,
            two_factor_attempt_count: 0,
            two_factor_lock_until: null,
            updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId);

    if (error) {
        throw new Error(error.message);
    }

    return { enabled: false };
}

export async function getOptionalSecurityContext() {
    const headersModule = await import("next/headers").catch(() => null);
    const headersList = headersModule ? await headersModule.headers() : null;
    const userAgent = headersList?.get("user-agent") || "Unknown device";
    const forwardedFor = headersList?.get("x-forwarded-for") || headersList?.get("x-real-ip") || "unknown";
    return { userAgent, forwardedFor };
}
