import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials in env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
    console.log("=== 1. Checking Users in 'User' table ===");
    const { data: users, error: uErr } = await supabase
        .from('User')
        .select('*');
    
    if (uErr) {
        console.error("Error fetching users:", uErr);
    } else {
        console.log(`Found ${users.length} users:`);
        users.forEach(u => {
            console.log(`ID: "${u.id}" | Email: "${u.email}" | Name: "${u.name}" | Role: "${u.role}"`);
        });
    }

    console.log("\n=== 2. Checking Posts in 'Post' table ===");
    const { data: posts, error: pErr } = await supabase
        .from('Post')
        .select('id, authorId, content')
        .limit(5);

    if (pErr) {
        console.error("Error fetching posts:", pErr);
    } else {
        console.log(`Found ${posts.length} posts:`);
        posts.forEach(p => {
            console.log(`Post ID: "${p.id}" | authorId: "${p.authorId}" | Content: "${p.content.slice(0, 30)}"`);
        });
    }

    console.log("\n=== 3. Checking Comments in 'Comment' table ===");
    const { data: comments, error: cErr } = await supabase
        .from('Comment')
        .select('id, postId, authorId, content')
        .limit(5);

    if (cErr) {
        console.error("Error fetching comments:", cErr);
    } else {
        console.log(`Found ${comments.length} comments:`);
        comments.forEach(c => {
            console.log(`Comment ID: "${c.id}" | postId: "${c.postId}" | authorId: "${c.authorId}"`);
        });
    }
}

main().catch(err => {
    console.error("Exception:", err);
    process.exit(1);
});
