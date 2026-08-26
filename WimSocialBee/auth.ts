import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { supabase } from "@/lib/supabase"

export const { handlers, auth, signIn, signOut } = NextAuth({
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    trustHost: true,
    providers: [
        Credentials({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                const { email, password } = credentials as { email: string; password: string }
                
                console.log("[AUTH] Attempting login for:", email);

                // Real database lookup instead of mock data
                const { data: user, error } = await supabase
                    .from('User')
                    .select('*')
                    .eq('email', email)
                    .single();

                if (error) {
                    console.error("[AUTH] Supabase error:", error.message);
                    return null;
                }

                if (!user) {
                    console.warn("[AUTH] No user found with email:", email);
                    return null;
                }
                
                // WARNING: This assumes the password in the DB is stored as plain text for now, 
                // matches the original dummy data approach. In a production app, use bcrypt/argon2.
                if (user.password !== password) {
                    console.warn("[AUTH] Password mismatch for user:", email);
                    return null;
                }

                console.log("[AUTH] Successful login for:", email);
                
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
