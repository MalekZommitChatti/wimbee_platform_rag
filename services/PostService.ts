import { getPosts, createPost, deletePost, updatePost, toggleLike, addComment, getComments } from "@/actions/post";
import { Post } from "@/types/types";

class PostService {
    async getAllPosts(): Promise<Post[]> {
        return await getPosts();
    }

    async createPost(content: string, author: Post["author"], image?: string) {
        // Author argument is ignored as server action uses session user
        return await createPost(content, image);
    }

    async deletePost(id: string): Promise<void> {
        await deletePost(id);
    }

    async updatePost(id: string, content: string): Promise<void> {
        await updatePost(id, content);
    }

    async toggleLike(postId: string): Promise<void> {
        await toggleLike(postId);
    }

    async addComment(postId: string, content: string): Promise<any> {
        return await addComment(postId, content);
    }

    async getComments(postId: string): Promise<any[]> {
        return await getComments(postId);
    }
}

export const postService = new PostService();
