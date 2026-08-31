import { Client } from "pg";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });

const databaseUrl =
    process.env.DATABASE_URL ||
    process.env.DIRECT_URL;

if (!databaseUrl) {
    console.error("Missing DATABASE_URL or DIRECT_URL in .env");
    process.exit(1);
}

const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
});

const sql = `
CREATE TABLE IF NOT EXISTS public.moderation_flags (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    content_type text NOT NULL,
    content_id text NOT NULL,
    author_id text NOT NULL,
    flag_type text NOT NULL,
    severity text NOT NULL DEFAULT 'medium',
    confidence double precision NOT NULL DEFAULT 0.0,
    categories jsonb NOT NULL DEFAULT '[]'::jsonb,
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'pending',
    action_taken text DEFAULT 'none',
    reviewed_by text,
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_status
    ON public.moderation_flags(status);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_severity
    ON public.moderation_flags(severity);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_content
    ON public.moderation_flags(content_type, content_id);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_author
    ON public.moderation_flags(author_id);

CREATE INDEX IF NOT EXISTS idx_moderation_flags_created
    ON public.moderation_flags(created_at DESC);
`;

async function run() {
    console.log("Starting moderation_flags migration...");

    try {
        await client.connect();
        console.log("✓ Connected to database");

        await client.query(sql);

        console.log("✓ moderation_flags table created");
        console.log("✓ Indices created");

        const result = await client.query(`
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'moderation_flags'
            ORDER BY ordinal_position;
        `);

        console.log("✓ Table verified");
        console.log(
            "Columns:",
            result.rows.map((row) => row.column_name).join(", ")
        );
    } catch (error) {
        console.error("Migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

run();