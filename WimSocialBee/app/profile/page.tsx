"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { postService } from "@/services/PostService";
import { PostCard } from "@/components/feed/PostCard";
import Link from "next/link";

export default function ProfilePage() {
  const { currentUser, status } = useAuth();
  const [tab, setTab] = useState<"all" | "posts" | "comments">("all");
  const [posts, setPosts] = useState<any[] | null>(null);
  const [comments, setComments] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const userId = currentUser.id;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const [{ posts: userPosts }, { comments: userComments }] = await Promise.all([
          postService.getPostsByUser(userId, 0, 12),
          postService.getCommentsByUser(userId, 0, 20),
        ]);

        if (cancelled) return;
        setPosts(userPosts || []);
        setComments(userComments || []);
      } catch (err: any) {
        console.error("Failed to load profile activity:", err);
        if (!cancelled) setError(err?.message || "Failed to load activity");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  if (status === "loading") return null;
  if (!currentUser) return null;

  const renderPosts = () => {
    if (isLoading && posts === null) return <div className="text-center py-8">Loading posts...</div>;
    if (!posts || posts.length === 0) return <div className="text-center py-8">No posts yet.</div>;
    return (
      <div className="space-y-4">
        {posts.map((p) => (
          <PostCard key={p.id} id={p.id} author={p.author} content={p.content} timestamp={p.timestamp} likes={p.likes} hasLiked={p.hasLiked} comments={p.comments} image={p.image} gifUrl={p.gifUrl} />
        ))}
      </div>
    );
  };

  const renderComments = () => {
    if (isLoading && comments === null) return <div className="text-center py-8">Loading comments...</div>;
    if (!comments || comments.length === 0) return <div className="text-center py-8">No comments yet.</div>;
    return (
      <div className="space-y-4">
        {comments.map((c) => (
          <div key={c.id} className="rounded-xl border border-border bg-card p-4">
            <div className="text-sm text-muted-foreground">On <Link href={`/post/${c.postId}`} className="text-primary hover:underline">related post</Link></div>
            <div className="mt-2 text-foreground">{c.text}</div>
            {c.gifUrl && (
              <div className="mt-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.gifUrl} alt="comment gif" className="max-h-48 w-auto rounded" />
              </div>
            )}
            <div className="mt-3 text-xs text-muted-foreground">{new Date(c.time).toLocaleString()}</div>
          </div>
        ))}
      </div>
    );
  };

  const renderContent = () => {
    if (tab === "posts") return renderPosts();
    if (tab === "comments") return renderComments();
    // all
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Posts</h3>
        {renderPosts()}
        <h3 className="text-lg font-semibold mt-6">Comments</h3>
        {renderComments()}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background px-6 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-background bg-secondary shadow-lg">
              <img src={currentUser.avatar} alt={currentUser.name} className="h-full w-full object-cover" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{currentUser.name}</h1>
              <p className="text-sm text-muted-foreground">{currentUser.jobTitle || "Team member"}</p>
              <div className="mt-2 text-xs text-muted-foreground">{currentUser.email}</div>
            </div>
          </div>

          <div className="mt-6">
            <div className="inline-flex rounded-lg bg-secondary/30 p-1">
              <button onClick={() => setTab("all")} className={`px-3 py-1 rounded-md ${tab === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>All</button>
              <button onClick={() => setTab("posts")} className={`px-3 py-1 rounded-md ${tab === "posts" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Posts</button>
              <button onClick={() => setTab("comments")} className={`px-3 py-1 rounded-md ${tab === "comments" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Comments</button>
            </div>
          </div>
        </div>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        {renderContent()}
      </div>
    </div>
  );
}

