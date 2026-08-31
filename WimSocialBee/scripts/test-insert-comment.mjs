import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function testComment() {
    console.log("=== Testing Comment Insertion ===");
    
    // 1. Get all users
    const { data: users, error: uErr } = await supabase.from('User').select('id, email, name');
    if (uErr) {
        console.error("Error getting users:", uErr);
        return;
    }
    console.log("Existing users in User table:", users);

    // 2. Get a post
    const { data: posts, error: pErr } = await supabase.from('Post').select('id, authorId').limit(1);
    if (pErr || !posts || posts.length === 0) {
        console.error("Error getting post:", pErr);
        return;
    }
    const postId = posts[0].id;
    console.log("Target Post ID:", postId);

    // 3. Test insert comment for each existing user
    for (const u of users) {
        const testCommentId = crypto.randomUUID();
        const { data, error } = await supabase
            .from('Comment')
            .insert({
                id: testCommentId,
                postId: postId,
                authorId: u.id,
                content: `Test comment from ${u.name} (${u.email})`,
                updatedAt: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console.error(`FAILED to insert comment for user ${u.email} (id: ${u.id}):`, error.message);
        } else {
            console.log(`SUCCESS inserted comment for user ${u.email} (id: ${u.id}) -> commentId: ${data.id}`);
            // Clean up test comment
            await supabase.from('Comment').delete().eq('id', testCommentId);
        }
    }
}

testComment().catch(console.error);
