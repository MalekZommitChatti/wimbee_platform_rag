import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAllReferences() {
    console.log("=== Checking User ID References across tables ===");

    const { data: users } = await supabase.from('User').select('id, email, name');
    const userIds = new Set((users || []).map(u => u.id));
    console.log(`Current User IDs (${userIds.size}):`, Array.from(userIds));

    // Check Posts
    const { data: posts } = await supabase.from('Post').select('id, authorId');
    const invalidPostAuthors = (posts || []).filter(p => !userIds.has(p.authorId));
    console.log(`Posts with invalid authorId: ${invalidPostAuthors.length}`);
    if (invalidPostAuthors.length > 0) console.log(invalidPostAuthors);

    // Check Comments
    const { data: comments } = await supabase.from('Comment').select('id, postId, authorId');
    const invalidCommentAuthors = (comments || []).filter(c => !userIds.has(c.authorId));
    console.log(`Comments with invalid authorId: ${invalidCommentAuthors.length}`);
    if (invalidCommentAuthors.length > 0) console.log(invalidCommentAuthors);

    // Check Announcements
    const { data: announcements } = await supabase.from('announcements').select('id, author_id');
    const invalidAnnAuthors = (announcements || []).filter(a => !userIds.has(a.author_id));
    console.log(`Announcements with invalid author_id: ${invalidAnnAuthors.length}`);
    if (invalidAnnAuthors.length > 0) console.log(invalidAnnAuthors);

    // Check Likes
    const { data: likes } = await supabase.from('Like').select('id, userId');
    const invalidLikes = (likes || []).filter(l => !userIds.has(l.userId));
    console.log(`Likes with invalid userId: ${invalidLikes.length}`);
    if (invalidLikes.length > 0) console.log(invalidLikes);
}

checkAllReferences().catch(console.error);
