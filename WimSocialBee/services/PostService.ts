import { getPosts, getPostById, createPost, deletePost, updatePost, toggleLike, addComment, getComments, deleteComment, getPostsByUser, getCommentsByUser, getPostsByHashtag as getPostsByHashtagAction, votePoll, getPollResults } from "@/actions/post";
import { Post } from "@/types/types";

export const POSTS_PAGE_SIZE = 8;
export const COMMENTS_PAGE_SIZE = 3;

export interface CommentItem {
    id: string | number;
    text: string;
    author: string;
    authorId?: string;
    avatar: string;
    gifUrl?: string;
    time: string;
}

class PostService {
    async getPostsPage(offset: number, limit: number = POSTS_PAGE_SIZE): Promise<{ posts: Post[]; hasMore: boolean }> {
        return await getPosts({ offset, limit });
    }

    async getPostById(id: string): Promise<any> {
        return await getPostById(id);
    }

    async createPost(
        content: string,
        author: Post["author"],
        image?: string,
        gifUrl?: string,
        audience: "public" | "connections" | "none" | "groups" = "public",
        groupIds: string[] = [],
        postType: string = "discussion",
        pollOptions: string[] = [],
        pollEndsAt?: string
    ) {
        // Author argument is ignored as server action uses session user
        return await createPost(content, image, gifUrl, audience, groupIds, postType, pollOptions, pollEndsAt);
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

    async addComment(postId: string, content: string, gifUrl?: string): Promise<any> {
        return await addComment(postId, content, gifUrl);
    }

    async deleteComment(commentId: string): Promise<void> {
        await deleteComment(commentId);
    }

    async getCommentsPage(
        postId: string,
        offset: number,
        limit: number = COMMENTS_PAGE_SIZE
    ): Promise<{ comments: CommentItem[]; hasMore: boolean }> {
        return await getComments(postId, { offset, limit });
    }

    async getPostsByUser(userId: string, offset: number = 0, limit: number = POSTS_PAGE_SIZE) {
        return await getPostsByUser(userId, { offset, limit });
    }

    async getCommentsByUser(userId: string, offset: number = 0, limit: number = 12) {
        return await getCommentsByUser(userId, { offset, limit });
    }

    async getPostsByHashtag(hashtag: string, offset: number = 0, limit: number = POSTS_PAGE_SIZE) {
        return await getPostsByHashtagAction(hashtag, { offset, limit });
    }

    async votePoll(optionId: string) {
        return await votePoll(optionId);
    }

    async getPollResults(postId: string) {
        return await getPollResults(postId);
    }
}

export const postService = new PostService();
