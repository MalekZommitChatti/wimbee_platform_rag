import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { Client } = pg;

async function migrate() {
    const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
    
    if (!connectionString) {
        console.log("No DIRECT_URL or DATABASE_URL provided. Connecting via Supabase URL/key fallback if applicable or checking envs.");
    }

    console.log("Connecting to PostgreSQL...");
    const client = new Client({
        connectionString: connectionString,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        console.log("Connected to Database successfully.");

        // 1. Groups table
        await client.query(`
            CREATE TABLE IF NOT EXISTS "groups" (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                name text UNIQUE NOT NULL,
                description text,
                color text DEFAULT '#3b82f6',
                created_by text,
                created_at timestamp with time zone DEFAULT now(),
                updated_at timestamp with time zone DEFAULT now()
            );
        `);
        console.log("Verified 'groups' table.");

        // 2. Group Members junction table
        await client.query(`
            CREATE TABLE IF NOT EXISTS "group_members" (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                group_id uuid NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
                user_id text NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
                added_at timestamp with time zone DEFAULT now(),
                UNIQUE(group_id, user_id)
            );
            CREATE INDEX IF NOT EXISTS idx_group_members_user ON "group_members"(user_id);
            CREATE INDEX IF NOT EXISTS idx_group_members_group ON "group_members"(group_id);
        `);
        console.log("Verified 'group_members' table and indexes.");

        // 3. Post audience column & post_groups junction table
        await client.query(`
            ALTER TABLE "Post" ADD COLUMN IF NOT EXISTS audience text DEFAULT 'public';
            
            CREATE TABLE IF NOT EXISTS "post_groups" (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                post_id text NOT NULL REFERENCES "Post"(id) ON DELETE CASCADE,
                group_id uuid NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
                UNIQUE(post_id, group_id)
            );
            CREATE INDEX IF NOT EXISTS idx_post_groups_post ON "post_groups"(post_id);
            CREATE INDEX IF NOT EXISTS idx_post_groups_group ON "post_groups"(group_id);
        `);
        console.log("Verified 'post_groups' table and indexes.");

        // 4. Announcement target_audience column & announcement_groups table
        // Note: Check table name for Announcement (could be "Announcement" or "announcements")
        const resAnn = await client.query(`
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name IN ('Announcement', 'announcements');
        `);
        const annTable = resAnn.rows[0]?.table_name || 'Announcement';
        console.log(`Found announcement table: "${annTable}"`);

        await client.query(`
            ALTER TABLE "${annTable}" ADD COLUMN IF NOT EXISTS target_audience text DEFAULT 'everyone';
            
            CREATE TABLE IF NOT EXISTS "announcement_groups" (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                announcement_id text NOT NULL,
                group_id uuid NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
                UNIQUE(announcement_id, group_id)
            );
            CREATE INDEX IF NOT EXISTS idx_announcement_groups_ann ON "announcement_groups"(announcement_id);
            CREATE INDEX IF NOT EXISTS idx_announcement_groups_group ON "announcement_groups"(group_id);
        `);
        console.log("Verified 'announcement_groups' table and indexes.");

        // 5. user_privacy_settings
        await client.query(`
            CREATE TABLE IF NOT EXISTS "user_privacy_settings" (
                user_id text PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
                profile_visibility text DEFAULT 'public',
                post_visibility text DEFAULT 'public',
                email_visibility text DEFAULT 'public',
                phone_visibility text DEFAULT 'connections',
                connections_visibility text DEFAULT 'public',
                who_can_mention text DEFAULT 'everyone',
                who_can_connect text DEFAULT 'everyone',
                show_online_status boolean DEFAULT true,
                show_last_active boolean DEFAULT true,
                search_visibility boolean DEFAULT true,
                updated_at timestamp with time zone DEFAULT now()
            );
        `);
        console.log("Verified 'user_privacy_settings' table.");

        // 6. user_security_settings
        await client.query(`
            CREATE TABLE IF NOT EXISTS "user_security_settings" (
                user_id text PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
                two_factor_enabled boolean DEFAULT false,
                security_email_alerts boolean DEFAULT true,
                new_login_alerts boolean DEFAULT true,
                password_change_alerts boolean DEFAULT true,
                last_password_change timestamp with time zone,
                updated_at timestamp with time zone DEFAULT now()
            );
        `);
        console.log("Verified 'user_security_settings' table.");

        // 7. user_email_settings
        await client.query(`
            CREATE TABLE IF NOT EXISTS "user_email_settings" (
                user_id text PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
                notify_comments boolean DEFAULT true,
                notify_replies boolean DEFAULT true,
                notify_likes boolean DEFAULT true,
                notify_mentions boolean DEFAULT true,
                notify_connection_requests boolean DEFAULT true,
                notify_connection_accepted boolean DEFAULT true,
                notify_announcements boolean DEFAULT true,
                notify_prompts boolean DEFAULT true,
                notify_ai_tools boolean DEFAULT true,
                notify_security_alerts boolean DEFAULT true,
                notify_new_login boolean DEFAULT true,
                digest_frequency text DEFAULT 'weekly',
                updated_at timestamp with time zone DEFAULT now()
            );
        `);
        console.log("Verified 'user_email_settings' table.");

        console.log("\nALL MIGRATIONS COMPLETED SUCCESSFULLY!");
    } catch (err) {
        console.error("Migration error:", err);
    } finally {
        await client.end();
    }
}

migrate();
