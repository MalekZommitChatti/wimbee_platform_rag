import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

const REQUIRED_USERS = [
    {
        email: "admin@wimbee.com",
        password: "admin",
        name: "Admin User",
        role: "admin",
        category: "Management",
        jobTitle: "System Administrator",
        image: "https://api.dicebear.com/7.x/avataaars/svg?seed=admin"
    },
    {
        email: "topmanagement@wimbee.com",
        password: "password",
        name: "Top Management",
        role: "user",
        category: "Top Management",
        jobTitle: "Executive Director",
        image: "https://api.dicebear.com/7.x/avataaars/svg?seed=topmanagement"
    },
    {
        email: "hr@wimbee.com",
        password: "password",
        name: "HR Manager",
        role: "user",
        category: "HR",
        jobTitle: "Human Resources",
        image: "https://api.dicebear.com/7.x/avataaars/svg?seed=hr"
    },
    {
        email: "user@wimbee.com",
        password: "user",
        name: "Normal User",
        role: "user",
        category: "Public",
        jobTitle: "Software Engineer",
        image: "https://api.dicebear.com/7.x/avataaars/svg?seed=user"
    }
];

async function syncUsers() {
    console.log("=== 1. Checking auth.users via Supabase Admin API ===");
    const { data: { users: authUsers }, error: listErr } = await supabase.auth.admin.listUsers();
    
    if (listErr) {
        console.error("Error listing auth users:", listErr);
        return;
    }

    console.log(`Current auth.users count: ${authUsers.length}`);
    authUsers.forEach(u => console.log(`auth.user: ${u.id} -> ${u.email}`));

    // Map of email -> auth.user.id
    const emailToAuthId = new Map();
    for (const u of authUsers) {
        if (u.email) emailToAuthId.set(u.email.toLowerCase(), u.id);
    }

    // 2. Create missing users in auth.users
    for (const reqUser of REQUIRED_USERS) {
        let authId = emailToAuthId.get(reqUser.email.toLowerCase());
        
        if (!authId) {
            console.log(`Creating user in auth.users: ${reqUser.email}...`);
            const { data: created, error: createErr } = await supabase.auth.admin.createUser({
                email: reqUser.email,
                password: reqUser.password,
                email_confirm: true,
                user_metadata: {
                    name: reqUser.name,
                    role: reqUser.role,
                    category: reqUser.category,
                    jobTitle: reqUser.jobTitle
                }
            });

            if (createErr) {
                console.error(`Failed to create ${reqUser.email} in auth.users:`, createErr.message);
            } else {
                authId = created.user.id;
                console.log(`Created in auth.users: ${reqUser.email} -> ${authId}`);
                emailToAuthId.set(reqUser.email.toLowerCase(), authId);
            }
        } else {
            console.log(`User already exists in auth.users: ${reqUser.email} -> ${authId}`);
        }
    }

    console.log("\n=== 2. Checking public.\"User\" and syncing IDs ===");
    const { data: dbUsers, error: dbErr } = await supabase.from('User').select('*');
    if (dbErr) {
        console.error("Error reading public.User:", dbErr);
        return;
    }

    for (const reqUser of REQUIRED_USERS) {
        const authId = emailToAuthId.get(reqUser.email.toLowerCase());
        if (!authId) continue;

        const existingDbUser = (dbUsers || []).find(u => u.email?.toLowerCase() === reqUser.email.toLowerCase());

        if (!existingDbUser) {
            // Insert with authId
            console.log(`Inserting new public.User for ${reqUser.email} with id = ${authId}...`);
            const { error: insErr } = await supabase.from('User').insert({
                id: authId,
                email: reqUser.email,
                password: reqUser.password,
                name: reqUser.name,
                role: reqUser.role,
                category: reqUser.category,
                jobTitle: reqUser.jobTitle,
                image: reqUser.image,
                updatedAt: new Date().toISOString()
            });
            if (insErr) console.error("Insert error:", insErr.message);
        } else if (existingDbUser.id !== authId) {
            const oldId = existingDbUser.id;
            console.log(`Updating ID for ${reqUser.email}: ${oldId} -> ${authId}`);

            // To safely update primary key with FK references:
            // 1. Temporarily insert or update references
            // Let's update all dependent child tables
            console.log(`Cascading update from oldId ${oldId} to authId ${authId}...`);

            // We can update public.User id directly or insert new and migrate refs
            // Let's create new User record with authId
            const { error: insNewErr } = await supabase.from('User').upsert({
                id: authId,
                email: reqUser.email + ".new", // temporary email to avoid conflict
                password: reqUser.password,
                name: reqUser.name,
                role: reqUser.role,
                category: reqUser.category,
                jobTitle: reqUser.jobTitle,
                image: reqUser.image,
                updatedAt: new Date().toISOString()
            });
            if (insNewErr) console.error("Temp user insert error:", insNewErr.message);

            // Update child references:
            await supabase.from('Post').update({ authorId: authId }).eq('authorId', oldId);
            await supabase.from('Comment').update({ authorId: authId }).eq('authorId', oldId);
            await supabase.from('Like').update({ userId: authId }).eq('userId', oldId);
            await supabase.from('poll_votes').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('group_members').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('groups').update({ created_by: authId }).eq('created_by', oldId);
            await supabase.from('announcements').update({ author_id: authId }).eq('author_id', oldId);
            await supabase.from('Notification').update({ userId: authId }).eq('userId', oldId);
            await supabase.from('Notification').update({ actorId: authId }).eq('actorId', oldId);
            await supabase.from('push_subscriptions').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('chatsession').update({ userid: authId }).eq('userid', oldId);
            await supabase.from('ChatMessage').update({ userId: authId }).eq('userId', oldId);
            await supabase.from('Prompt').update({ authorId: authId }).eq('authorId', oldId);
            await supabase.from('user_privacy_settings').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('user_security_settings').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('user_email_settings').update({ user_id: authId }).eq('user_id', oldId);
            await supabase.from('moderation_flags').update({ author_id: authId }).eq('author_id', oldId);
            await supabase.from('user_requests').update({ user_id: authId }).eq('user_id', oldId);

            // Delete old User row and fix email on new User row
            await supabase.from('User').delete().eq('id', oldId);
            await supabase.from('User').update({ email: reqUser.email }).eq('id', authId);

            console.log(`Successfully migrated ${reqUser.email} to ID: ${authId}`);
        } else {
            console.log(`public.User already matched auth.users for ${reqUser.email}: ${authId}`);
        }
    }

    console.log("\n=== 3. Final Verification ===");
    const { data: { users: finalAuth } } = await supabase.auth.admin.listUsers();
    console.log("auth.users:");
    finalAuth.forEach(u => console.log(`  id: ${u.id} | email: ${u.email}`));

    const { data: finalDb } = await supabase.from('User').select('id, email, name, role');
    console.log("public.User:");
    finalDb.forEach(u => console.log(`  id: ${u.id} | email: ${u.email} | name: ${u.name}`));
}

syncUsers().catch(console.error);
