"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, ArrowRight, Sparkles } from "lucide-react";
import Image from "next/image";

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [verificationCode, setVerificationCode] = useState("");
    const [requires2FA, setRequires2FA] = useState(false);
    const [resendSeconds, setResendSeconds] = useState(0);
    const [rateLimited, setRateLimited] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleLogin = async (e?: React.FormEvent) => {
        e?.preventDefault();
        setError(null);
        setIsLoading(true);
        const isCodeAttempt = requires2FA;
        const submittedCode = verificationCode;

        try {
            const result = await signIn("credentials", {
                email,
                password,
                ...(isCodeAttempt ? { code: submittedCode } : {}),
                redirect: false,
            });

            if (result?.error) {
                const authCode = (result.code || "").toUpperCase();
                if (authCode === "2FA_REQUIRED" || authCode === "TWO_FACTOR_REQUIRED") {
                    setRequires2FA(true);
                    setVerificationCode("");
                    setRateLimited(false);
                    setResendSeconds(60);
                    setError("A 6-digit code was sent to your email. Enter it to continue.");
                    return;
                }
                if (isCodeAttempt && authCode === "TWO_FACTOR_INVALID") {
                    setError("The verification code is incorrect or has expired.");
                    return;
                }
                if (authCode === "TWO_FACTOR_RATE_LIMITED") {
                    setRateLimited(true);
                    setResendSeconds(300);
                    setError("Too many verification attempts. Please wait a few minutes and try again.");
                    return;
                }
                setError("Invalid email or password. Please try again.");
            } else {
                setRequires2FA(false);
                setVerificationCode("");
                router.push("/");
                router.refresh();
            }
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendCode = async () => {
        if (!email || !password) {
            setError("Enter your email and password first.");
            return;
        }

        setError(null);
        setVerificationCode("");
        setRequires2FA(true);
        setRateLimited(false);
        setIsLoading(true);

        try {
            const result = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            const authCode = (result?.code || "").toUpperCase();
            if (authCode === "2FA_REQUIRED" || authCode === "TWO_FACTOR_REQUIRED") {
                setResendSeconds(60);
                setError("A new 6-digit code has been sent to your email.");
                return;
            }

            if (result?.error) {
                if (authCode === "TWO_FACTOR_RATE_LIMITED") {
                    setRateLimited(true);
                    setError("Too many verification attempts. Please wait a few minutes and try again.");
                } else {
                    setError("Unable to resend the verification code. Please try again.");
                }
            }
        } catch {
            setError("Could not resend the verification code.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (resendSeconds <= 0) return;
        const timer = window.setInterval(() => {
            setResendSeconds((seconds) => {
                const next = Math.max(0, seconds - 1);
                if (next === 0) setRateLimited(false);
                return next;
            });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [resendSeconds]);

    const closeTwoFactorModal = () => {
        if (isLoading) return;
        setRequires2FA(false);
        setVerificationCode("");
        setError(null);
        setRateLimited(false);
        setResendSeconds(0);
    };

    return (
        <div className="flex min-h-screen">
            {/* Left Panel — Branding */}
            <div
                className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
                style={{
                    background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 40%, #16213e 70%, #0f3460 100%)",
                }}
            >
                {/* Decorative orbs */}
                <div
                    style={{
                        position: "absolute",
                        top: "-80px",
                        right: "-80px",
                        width: "360px",
                        height: "360px",
                        borderRadius: "50%",
                        background: "radial-gradient(circle, rgba(99,102,241,0.3) 0%, transparent 70%)",
                        pointerEvents: "none",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        bottom: "60px",
                        left: "-60px",
                        width: "280px",
                        height: "280px",
                        borderRadius: "50%",
                        background: "radial-gradient(circle, rgba(168,85,247,0.2) 0%, transparent 70%)",
                        pointerEvents: "none",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        width: "600px",
                        height: "600px",
                        borderRadius: "50%",
                        border: "1px solid rgba(255,255,255,0.04)",
                        pointerEvents: "none",
                    }}
                />

                {/* Logo */}
                <div className="relative z-10">
                    <Image
                        src="/image/logo/wimbee-logo.png"
                        alt="Wimbee Together"
                        width={180}
                        height={50}
                        className="h-auto w-44"
                        style={{ filter: "invert(1) brightness(1.2)" }}
                        priority
                    />
                </div>

                {/* Center content */}
                <div className="relative z-10 space-y-8">
                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "6px 14px",
                            borderRadius: "999px",
                            background: "rgba(99,102,241,0.15)",
                            border: "1px solid rgba(99,102,241,0.3)",
                        }}
                    >
                        <Sparkles style={{ width: "14px", height: "14px", color: "#818cf8" }} />
                        <span style={{ color: "#818cf8", fontSize: "12px", fontWeight: 600 }}>
                            Your workplace, reimagined
                        </span>
                    </div>

                    <div>
                        <h1
                            style={{
                                color: "#fff",
                                fontSize: "48px",
                                fontWeight: 800,
                                lineHeight: 1.1,
                                letterSpacing: "-0.03em",
                                marginBottom: "20px",
                            }}
                        >
                            Connect, collaborate
                            <br />
                            <span
                                style={{
                                    background: "linear-gradient(90deg, #818cf8, #a78bfa)",
                                    WebkitBackgroundClip: "text",
                                    WebkitTextFillColor: "transparent",
                                }}
                            >
                                and grow together.
                            </span>
                        </h1>
                        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "16px", lineHeight: 1.6, maxWidth: "360px" }}>
                            Your all-in-one internal platform for teams — social, HR tools, AI assistants and more.
                        </p>
                    </div>

                    {/* Feature pills */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                        {["Social Feed", "HR Tools", "AI Assistants", "Goal Tracking"].map((f) => (
                            <span
                                key={f}
                                style={{
                                    padding: "6px 14px",
                                    borderRadius: "999px",
                                    background: "rgba(255,255,255,0.06)",
                                    border: "1px solid rgba(255,255,255,0.1)",
                                    color: "rgba(255,255,255,0.7)",
                                    fontSize: "13px",
                                    fontWeight: 500,
                                }}
                            >
                                {f}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <p className="relative z-10" style={{ color: "rgba(255,255,255,0.25)", fontSize: "13px" }}>
                    © {new Date().getFullYear()} Wimbee Together. All rights reserved.
                </p>
            </div>

            {/* Right Panel — Sign-In Form */}
            <div
                className="flex w-full lg:w-1/2 flex-col items-center justify-center p-8"
                style={{ background: "var(--background)" }}
            >
                <div style={{ width: "100%", maxWidth: "400px" }}>
                    {/* Mobile logo */}
                    <div className="flex lg:hidden items-center mb-10">
                        <Image
                            src="/image/logo/wimbee-logo.png"
                            alt="Wimbee Together"
                            width={160}
                            height={44}
                            className="h-auto w-40 logo-adaptive"
                            priority
                        />
                    </div>

                    {/* Heading */}
                    <div style={{ marginBottom: "36px" }}>
                        <h2
                            style={{
                                fontSize: "28px",
                                fontWeight: 800,
                                color: "var(--foreground)",
                                letterSpacing: "-0.02em",
                                marginBottom: "8px",
                            }}
                        >
                            Welcome back
                        </h2>
                        <p style={{ color: "var(--muted-foreground)", fontSize: "15px" }}>
                            Sign in to your Wimbee account
                        </p>
                    </div>

                    {/* Error */}
                    {error && (
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "12px 16px",
                                borderRadius: "12px",
                                background: "rgba(239,68,68,0.08)",
                                border: "1px solid rgba(239,68,68,0.2)",
                                marginBottom: "20px",
                            }}
                        >
                            <div
                                style={{
                                    width: "6px",
                                    height: "6px",
                                    borderRadius: "50%",
                                    background: "#ef4444",
                                    flexShrink: 0,
                                }}
                            />
                            <p style={{ color: "#ef4444", fontSize: "14px", fontWeight: 500 }}>{error}</p>
                        </div>
                    )}

                    {/* Form */}
                    <form id="login-form" onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                        {/* Email */}
                        <div>
                            <label
                                htmlFor="email"
                                style={{
                                    display: "block",
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    color: "var(--foreground)",
                                    marginBottom: "6px",
                                }}
                            >
                                Email address
                            </label>
                            <div style={{ position: "relative" }}>
                                <Mail
                                    style={{
                                        position: "absolute",
                                        left: "14px",
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                        width: "16px",
                                        height: "16px",
                                        color: "var(--muted-foreground)",
                                        pointerEvents: "none",
                                    }}
                                />
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@wimbee.com"
                                    style={{
                                        width: "100%",
                                        padding: "12px 14px 12px 42px",
                                        borderRadius: "12px",
                                        border: "1.5px solid var(--border)",
                                        background: "var(--card)",
                                        color: "var(--foreground)",
                                        fontSize: "14px",
                                        outline: "none",
                                        transition: "border-color 0.2s",
                                        boxSizing: "border-box",
                                    }}
                                    onFocus={(e) => (e.target.style.borderColor = "#6366f1")}
                                    onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label
                                htmlFor="password"
                                style={{
                                    display: "block",
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    color: "var(--foreground)",
                                    marginBottom: "6px",
                                }}
                            >
                                Password
                            </label>
                            <div style={{ position: "relative" }}>
                                <Lock
                                    style={{
                                        position: "absolute",
                                        left: "14px",
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                        width: "16px",
                                        height: "16px",
                                        color: "var(--muted-foreground)",
                                        pointerEvents: "none",
                                    }}
                                />
                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    style={{
                                        width: "100%",
                                        padding: "12px 44px 12px 42px",
                                        borderRadius: "12px",
                                        border: "1.5px solid var(--border)",
                                        background: "var(--card)",
                                        color: "var(--foreground)",
                                        fontSize: "14px",
                                        outline: "none",
                                        transition: "border-color 0.2s",
                                        boxSizing: "border-box",
                                    }}
                                    onFocus={(e) => (e.target.style.borderColor = "#6366f1")}
                                    onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    style={{
                                        position: "absolute",
                                        right: "14px",
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                        background: "none",
                                        border: "none",
                                        cursor: "pointer",
                                        color: "var(--muted-foreground)",
                                        padding: "0",
                                        display: "flex",
                                        alignItems: "center",
                                    }}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? (
                                        <EyeOff style={{ width: "16px", height: "16px" }} />
                                    ) : (
                                        <Eye style={{ width: "16px", height: "16px" }} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Submit */}
                        <button
                            id="sign-in-btn"
                            type="submit"
                            disabled={isLoading}
                            style={{
                                marginTop: "8px",
                                width: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "10px",
                                padding: "13px 24px",
                                borderRadius: "12px",
                                border: "none",
                                background: isLoading
                                    ? "rgba(99,102,241,0.5)"
                                    : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                                color: "#fff",
                                fontSize: "15px",
                                fontWeight: 600,
                                cursor: isLoading ? "not-allowed" : "pointer",
                                boxShadow: "0 4px 20px rgba(99,102,241,0.35)",
                                transition: "opacity 0.2s, box-shadow 0.2s",
                            }}
                            onMouseEnter={(e) => {
                                if (!isLoading) (e.currentTarget.style.boxShadow = "0 6px 28px rgba(99,102,241,0.5)");
                            }}
                            onMouseLeave={(e) => {
                                (e.currentTarget.style.boxShadow = "0 4px 20px rgba(99,102,241,0.35)");
                            }}
                        >
                            {isLoading ? (
                                <div
                                    style={{
                                        width: "18px",
                                        height: "18px",
                                        border: "2px solid rgba(255,255,255,0.3)",
                                        borderTopColor: "#fff",
                                        borderRadius: "50%",
                                        animation: "spin 0.7s linear infinite",
                                    }}
                                />
                            ) : (
                                <ArrowRight style={{ width: "18px", height: "18px" }} />
                            )}
                            {isLoading ? "Signing in…" : "Sign in"}
                        </button>
                    </form>

                    {/* Hint */}
                    <p
                        style={{
                            marginTop: "28px",
                            textAlign: "center",
                            fontSize: "13px",
                            color: "var(--muted-foreground)",
                            lineHeight: 1.6,
                        }}
                    >
                        By signing in you agree to our{" "}
                        <span style={{ color: "var(--foreground)", fontWeight: 500 }}>
                            internal communication policies
                        </span>
                        .
                    </p>
                </div>
            </div>

            {requires2FA && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="two-factor-title"
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 50,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "20px",
                        background: "rgba(15, 23, 42, 0.62)",
                        backdropFilter: "blur(4px)",
                    }}
                >
                    <div
                        style={{
                            width: "100%",
                            maxWidth: "440px",
                            padding: "28px",
                            borderRadius: "20px",
                            background: "var(--card)",
                            color: "var(--foreground)",
                            boxShadow: "0 24px 80px rgba(15, 23, 42, 0.3)",
                        }}
                    >
                        <h2 id="two-factor-title" style={{ margin: 0, fontSize: "22px", fontWeight: 700 }}>
                            Two-factor authentication
                        </h2>
                        <p style={{ margin: "10px 0 22px", color: "var(--muted-foreground)", lineHeight: 1.5 }}>
                            A 6-digit verification code was sent to your email.
                        </p>

                        {error && (
                            <div
                                role="alert"
                                style={{
                                    marginBottom: "16px",
                                    padding: "11px 12px",
                                    borderRadius: "10px",
                                    color: "#b91c1c",
                                    background: "#fef2f2",
                                    fontSize: "13px",
                                }}
                            >
                                {error}
                            </div>
                        )}

                        <label htmlFor="verification-code" style={{ display: "block", marginBottom: "7px", fontSize: "13px", fontWeight: 600 }}>
                            Verification code
                        </label>
                        <input
                            id="verification-code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            autoFocus
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            placeholder="123456"
                            disabled={isLoading || rateLimited}
                            style={{
                                width: "100%",
                                padding: "14px",
                                borderRadius: "12px",
                                border: "1.5px solid var(--border)",
                                background: "var(--background)",
                                color: "var(--foreground)",
                                fontSize: "22px",
                                textAlign: "center",
                                letterSpacing: "0.35em",
                                outline: "none",
                                boxSizing: "border-box",
                            }}
                        />

                        <button
                            type="submit"
                            form="login-form"
                            disabled={isLoading || rateLimited || verificationCode.length !== 6}
                            style={{
                                width: "100%",
                                marginTop: "16px",
                                padding: "13px",
                                border: "none",
                                borderRadius: "12px",
                                background: isLoading || rateLimited || verificationCode.length !== 6 ? "rgba(99,102,241,0.45)" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                                color: "#fff",
                                fontWeight: 600,
                                cursor: isLoading || rateLimited || verificationCode.length !== 6 ? "not-allowed" : "pointer",
                            }}
                        >
                            {isLoading ? "Verifying…" : "Verify & Sign In"}
                        </button>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", gap: "12px" }}>
                            <button
                                type="button"
                                onClick={handleResendCode}
                                disabled={isLoading || rateLimited || resendSeconds > 0}
                                style={{
                                    border: "none",
                                    background: "none",
                                    padding: 0,
                                    color: isLoading || rateLimited || resendSeconds > 0 ? "var(--muted-foreground)" : "#6366f1",
                                    fontWeight: 600,
                                    cursor: isLoading || rateLimited || resendSeconds > 0 ? "not-allowed" : "pointer",
                                }}
                            >
                                {resendSeconds > 0 ? `Resend Code (${resendSeconds}s)` : "Resend Code"}
                            </button>
                            <button
                                type="button"
                                onClick={closeTwoFactorModal}
                                disabled={isLoading}
                                style={{ border: "none", background: "none", padding: 0, color: "var(--muted-foreground)", cursor: isLoading ? "not-allowed" : "pointer" }}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
