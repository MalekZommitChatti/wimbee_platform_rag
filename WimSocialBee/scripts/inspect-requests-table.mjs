import { Client } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env" });

const databaseUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;

const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
});

async function inspect() {
    try {
        await client.connect();
        const result = await client.query(`
            SELECT column_name, data_type, is_nullable, column_default
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'user_requests'
            ORDER BY ordinal_position;
        `);
        console.log("Columns in public.user_requests:", result.rows);
    } catch (err) {
        console.error("Error inspecting:", err.message);
    } finally {
        await client.end();
    }
}
inspect();
