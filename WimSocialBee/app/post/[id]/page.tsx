import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getPostById, getComments } from "@/actions/post";
import { PostDetailView } from "@/components/feed/PostDetailView";

interface PostPageProps {
    params: Promise<{ id: string }>;
}

async function getPublicOrigin() {
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
    if (configuredOrigin) return configuredOrigin.replace(/\/$/, "");

    const requestHeaders = await headers();
    const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
    const protocol = requestHeaders.get("x-forwarded-proto") || "http";
    if (!host) throw new Error("A public site URL or request host is required to generate post metadata");
    return `${protocol}://${host}`;
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
    const { id } = await params;
    const post = await getPostById(id);
    const origin = await getPublicOrigin();
    const postUrl = `${origin}/post/${id}`;

    if (!post) {
        return {
            title: "Post not found | Wimbee Together",
            robots: { index: false, follow: false },
        };
    }

    const description = post.content.trim().slice(0, 200);
    const title = `${post.author.name} on Wimbee Together`;
    const imageUrl = post.image ? new URL(post.image, origin).toString() : undefined;

    return {
        title,
        description,
        alternates: { canonical: postUrl },
        openGraph: {
            type: "article",
            url: postUrl,
            title,
            description,
            siteName: "Wimbee Together",
            ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
        },
        twitter: {
            card: imageUrl ? "summary_large_image" : "summary",
            title,
            description,
            ...(imageUrl ? { images: [imageUrl] } : {}),
        },
    };
}

export default async function PostPage({ params }: PostPageProps) {
    const { id } = await params;

    const [post, commentsResult] = await Promise.all([
        getPostById(id),
        getComments(id, { offset: 0, limit: 5 }),
    ]);

    if (!post) {
        notFound();
    }

    return (
        <PostDetailView
            post={post}
            initialComments={commentsResult.comments}
            initialHasMore={commentsResult.hasMore}
        />
    );
}
