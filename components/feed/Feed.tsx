"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { CreatePost } from "./CreatePost";
import { PostCard } from "./PostCard";
import { postService } from "@/services/PostService";
import { Post } from "@/types/types";

export function Feed() {
    const [posts, setPosts] = useState<Post[]>([]);
    const { currentUser } = useAuth();

    useEffect(() => {
        loadPosts();
    }, []);

    const loadPosts = async () => {
        const loadedPosts = await postService.getAllPosts();
        setPosts(loadedPosts);
    };

    const handlePostCreated = async (content: string, image?: string) => {
        if (!currentUser) return;

        await postService.createPost(content, {
            name: currentUser.name,
            role: currentUser.jobTitle || "Employee",
            avatar: currentUser.avatar,
        }, image);
        await loadPosts();
    };

    const handleDeletePost = async (id: string) => {
        await postService.deletePost(id);
        await loadPosts();
    };

    const handleUpdatePost = async (id: string, content: string) => {
        await postService.updatePost(id, content);
        await loadPosts();
    };

    return (
        <div className="mx-auto max-w-2xl">
            <CreatePost onPostCreated={handlePostCreated} />
            <div className="space-y-4">
                {posts.map((post) => (
                    <PostCard
                        key={post.id}
                        {...post}
                        onDelete={handleDeletePost}
                        onUpdate={handleUpdatePost}
                    />
                ))}
            </div>
        </div>
    );
}
