import NextAuth from "next-auth"
import { auth } from "@/auth"

export default auth((req) => {
    const { nextUrl } = req;
    const isLoggedIn = !!req.auth;
    const isLoginPage = nextUrl.pathname === "/login";
    const isPublicPost = /^\/post\/[^/]+$/.test(nextUrl.pathname);

    if (!isLoggedIn && !isLoginPage && !isPublicPost) {
        return Response.redirect(new URL("/login", nextUrl));
    }
})

export const config = {
    matcher: ["/((?!api|image|_next/static|_next/image|favicon.ico).*)"],
};


