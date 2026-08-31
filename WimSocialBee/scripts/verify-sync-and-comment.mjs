import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

async function verify() {
    console.log("=== 1. Querying auth.users ===");
    const { data: { users: authUsers }, error: authErr } = await supabase.auth.admin.listUsers();
    if (authErr) {
        console.error("auth.users error:", authErr);
        return;
    }
    console.log(`Total auth.users: ${authUsers.length}`);
    authUsers.forEach(u => console.log(`  auth.user: id="${u.id}" | email="${u.email}"`));

    console.log("\n=== 2. Querying public.\"User\" ===");
    const { data: dbUsers, error: dbErr } = await supabase.from('User').select('id, email, name, role, category');
    if (dbErr) {
        console.error("public.User error:", dbErr);
        return;
    }
    console.log(`Total public.User: ${dbUsers.length}`);
    dbUsers.forEach(u => console.log(`  public.User: id="${u.id}" | email="${u.email}" | name="${u.name}"`));

    console.log("\n=== 3. Verifying ID Match (auth.users.id === public.User.id) ===");
    for (const au of authUsers) {
        const matchingDb = dbUsers.find(du => du.email?.toLowerCase() === au.email?.toLowerCase());
        if (!matchingDb) {
            console.error(`MISSING public.User for auth.user: ${au.email}`);
        } else if (matchingDb.id !== au.id) {
            console.error(`ID MISMATCH for ${au.email}: auth=${au.id} vs db=${matchingDb.id}`);
        } else {
            console.log(`MATCH OK: ${au.email} -> ${au.id}`);
        }
    }

    console.log("\n=== 4. Testing Real Comment Insertion for each User ===");
    const { data: posts } = await supabase.from('Post').select('id, authorId').limit(1);
    if (!posts || posts.length === 0) {
        console.error("No posts found to comment on");
        return;
    }
    const targetPostId = posts[0].id;
    console.log("Testing on Post ID:", targetPostId);

    for (const u of dbUsers) {
        const testCommentId = crypto.randomUUID();
        const { data: comment, error: cErr } = await supabase
            .from('Comment')
            .insert({
                id: testCommentId,
                postId: targetPostId,
                authorId: u.id,
                content: `Verified comment sync test by ${u.name} (${u.email})`,
                updatedAt: new Date().toISOString()
            })
            .select()
            .single();

        if (cErr) {
            console.error(`FAILED comment insert for ${u.email} (id: ${u.id}):`, cErr.message);
        } else {
            console.log(`SUCCESS: Comment inserted for ${u.email} (id: ${u.id}) -> commentId: ${comment.id}`);
            // Clean up test comment
            await supabase.from('Comment').delete().eq('id', testCommentId);
        }
    }
}

verify().catch(console.error);
