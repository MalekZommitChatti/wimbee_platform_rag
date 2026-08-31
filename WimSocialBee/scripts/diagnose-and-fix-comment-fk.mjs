import { Client } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env" });

const databaseUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;

if (!databaseUrl) {
    console.error("Missing DATABASE_URL or DIRECT_URL in .env");
    process.exit(1);
}

const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
});

async function main() {
    await client.connect();
    console.log("=== 1. Checking columns and types for User and Comment ===");
    const cols = await client.query(`
        SELECT table_name, column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name IN ('User', 'Comment', 'Post')
        ORDER BY table_name, ordinal_position;
    `);
    console.log("Columns:", cols.rows);

    console.log("\n=== 2. Checking foreign key constraints on Comment ===");
    const fks = await client.query(`
        SELECT
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
            ON ccu.constraint_name = tc.constraint_name
            AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_name = 'Comment';
    `);
    console.log("Comment Foreign Keys:", fks.rows);

    console.log("\n=== 3. Checking existing users in public.\"User\" ===");
    const users = await client.query(`SELECT "id", "email", "name", "role" FROM public."User" LIMIT 20;`);
    console.log("Users in DB:", users.rows);

    console.log("\n=== 4. Checking sample posts in public.\"Post\" ===");
    const posts = await client.query(`SELECT "id", "authorId", "content" FROM public."Post" LIMIT 5;`);
    console.log("Posts in DB:", posts.rows);

    await client.end();
}

main().catch(err => {
    console.error("Error:", err);
    process.exit(1);
});
