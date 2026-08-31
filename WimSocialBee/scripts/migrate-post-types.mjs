/**
 * Idempotent migration: Post Types & Poll support
 *
 * Adds:
 *  - Post.post_type  (text, default 'discussion')
 *  - Post.poll_ends_at (timestamptz, nullable)
 *  - poll_options table (id, post_id, option_text, created_at)
 *  - poll_votes  table (id, poll_option_id, user_id, created_at)
 *
 * Safe to re-run – every statement uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
 */

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function run() {
    console.log("Starting post-types migration…");

    // 1. Add post_type column
    const { error: e1 } = await supabase.rpc("exec_sql", {
        query: `ALTER TABLE "Post" ADD COLUMN IF NOT EXISTS post_type text NOT NULL DEFAULT 'discussion';`,
    });
    if (e1) console.warn("post_type column:", e1.message);
    else console.log("✓ Post.post_type ensured");

    // 2. Add poll_ends_at column
    const { error: e2 } = await supabase.rpc("exec_sql", {
        query: `ALTER TABLE "Post" ADD COLUMN IF NOT EXISTS poll_ends_at timestamptz;`,
    });
    if (e2) console.warn("poll_ends_at column:", e2.message);
    else console.log("✓ Post.poll_ends_at ensured");

    // 3. Create poll_options table
    const { error: e3 } = await supabase.rpc("exec_sql", {
        query: `
            CREATE TABLE IF NOT EXISTS poll_options (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                post_id text NOT NULL REFERENCES "Post"(id) ON DELETE CASCADE,
                option_text text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            );
        `,
    });
    if (e3) console.warn("poll_options table:", e3.message);
    else console.log("✓ poll_options table ensured");

    // 4. Create poll_votes table
    const { error: e4 } = await supabase.rpc("exec_sql", {
        query: `
            CREATE TABLE IF NOT EXISTS poll_votes (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                post_id text NOT NULL REFERENCES "Post"(id) ON DELETE CASCADE,
                option_id uuid NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
                user_id text NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now(),
                CONSTRAINT poll_votes_post_user_unique UNIQUE (post_id, user_id)
            );
        `,
    });
    if (e4) console.warn("poll_votes table:", e4.message);
    else console.log("✓ poll_votes table ensured");

    // 6. Index for fast vote lookups by user
    const { error: e6 } = await supabase.rpc("exec_sql", {
        query: `CREATE INDEX IF NOT EXISTS idx_poll_votes_user ON poll_votes(user_id);`,
    });
    if (e6) console.warn("poll_votes index:", e6.message);
    else console.log("✓ poll_votes user index ensured");

    console.log("\nMigration complete.");
}

run().catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
});
