import NextAuth from "next-auth"
import { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { supabase } from "@/lib/supabase"
import { getUserSecuritySettingsRow, issueTwoFactorChallengeForUser, verifyTwoFactorChallengeForUser } from "@/lib/security"

class TwoFactorRequiredError extends CredentialsSignin {
    constructor() {
        super()
        this.code = "2FA_REQUIRED"
    }
}

class TwoFactorInvalidError extends CredentialsSignin {
    constructor() {
        super()
        this.code = "TWO_FACTOR_INVALID"
    }
}

class TwoFactorRateLimitedError extends CredentialsSignin {
    constructor() {
        super()
        this.code = "TWO_FACTOR_RATE_LIMITED"
    }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    trustHost: true,
    providers: [
        Credentials({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
                code: { label: "Verification Code", type: "text" },
            },
            async authorize(credentials) {
                const { email, password, code } = credentials as { email?: string; password?: string; code?: string }
                if (!email || !password) {
                    return null;
                }

                const normalizedEmail = String(email).trim().toLowerCase();

                const { data: user, error } = await supabase
                    .from('User')
                    .select('*')
                    .eq('email', normalizedEmail)
                    .single();

                if (error) {
                    return null;
                }

                if (!user) {
                    return null;
                }

                if (user.password !== password) {
                    return null;
                }

                const security = await getUserSecuritySettingsRow(user.id)
                if (security.two_factor_enabled) {
                    const candidateCode = (code || '').trim();
                    if (!candidateCode) {
                        try {
                            await issueTwoFactorChallengeForUser(user.id);
                        } catch (error) {
                            const message = error instanceof Error ? error.message.toLowerCase() : "";
                            if (message.includes("wait") || message.includes("too many")) {
                                throw new TwoFactorRateLimitedError();
                            }
                            throw error;
                        }
                        throw new TwoFactorRequiredError();
                    }

                    const validation = await verifyTwoFactorChallengeForUser(user.id, candidateCode);
                    if (!validation.ok) {
                        throw validation.reason === 'rate-limited'
                            ? new TwoFactorRateLimitedError()
                            : new TwoFactorInvalidError();
                    }
                }

                const { sendOptionalSecurityEmail } = await import("@/lib/security-email");
                await sendOptionalSecurityEmail({
                    userId: user.id,
                    type: "new_login",
                    subject: "New sign-in to your Wimbee account",
                    text: "A new sign-in was detected on your Wimbee account.",
                    html: "<p>A new sign-in was detected on your Wimbee account.</p>",
                });

                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    image: user.image,
                    role: user.role,
                    jobTitle: user.jobTitle,
                    category: user.category,
                }
            },
        }),
    ],
    session: {
        strategy: "jwt",
    },
    pages: {
        signIn: "/login",
    },
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id
                token.role = (user as any).role
                token.jobTitle = (user as any).jobTitle
                token.category = (user as any).category
            }
            return token
        },
        async session({ session, token }) {
            if (session.user) {
                (session.user as any).id = token.id as string
                ;(session.user as any).role = token.role as string
                ;(session.user as any).jobTitle = token.jobTitle as string
                ;(session.user as any).category = token.category as string
            }
            return session
        },
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user
            const isOnDashboard =
                nextUrl.pathname.startsWith("/") && nextUrl.pathname !== "/login"
            const isPublicPost = /^\/post\/[^/]+$/.test(nextUrl.pathname)

            if (isOnDashboard) {
                if (isLoggedIn || isPublicPost) return true
                return false // Redirect unauthenticated users to login page
            } else if (isLoggedIn) {
                return Response.redirect(new URL("/", nextUrl))
            }
            return true
        },
    },
})
