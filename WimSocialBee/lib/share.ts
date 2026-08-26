export function getPostUrl(postId: string): string {
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
    if (configuredOrigin) {
        return `${configuredOrigin.replace(/\/$/, "")}/post/${postId}`;
    }

    if (typeof window !== "undefined") {
        return `${window.location.origin}/post/${postId}`;
    }
    return `/post/${postId}`;
}

export function shareToLinkedIn(postUrl: string) {
    const url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(postUrl)}`;
    window.open(url, "_blank", "noopener,noreferrer,width=600,height=600");
}

export function shareViaEmail(postUrl: string, contentPreview?: string) {
    const subject = "Check out this post on WimSocialBee";
    const preview = contentPreview
        ? `\n\n"${contentPreview.slice(0, 200)}${contentPreview.length > 200 ? "..." : ""}"`
        : "";
    const body = `Hi,\n\nI wanted to share this post with you:\n${postUrl}${preview}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function shareToTeams(postUrl: string, contentPreview?: string) {
    const msgText = contentPreview
        ? `Check out this post: ${contentPreview.slice(0, 100)}`
        : "Check out this post on WimSocialBee";
    const url = `https://teams.microsoft.com/share?href=${encodeURIComponent(postUrl)}&msgText=${encodeURIComponent(msgText)}`;
    window.open(url, "_blank", "noopener,noreferrer,width=600,height=600");
}

export async function copyPostLink(postUrl: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(postUrl);
        return true;
    } catch {
        return false;
    }
}
