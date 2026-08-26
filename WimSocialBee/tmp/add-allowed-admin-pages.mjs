import pg from 'pg';

const { Client } = pg;

async function migrate() {
    const client = new Client({
        connectionString: process.env.DIRECT_URL,
        //ssl: { rejectUnauthorized: false }
        ssl: false
    });
    try {
        await client.connect();
        console.log('Connected to DB');
        await client.query(`ALTER TABLE "CategoryAccess" ADD COLUMN IF NOT EXISTS allowed_admin_pages jsonb DEFAULT '[]'::jsonb;`);
        console.log('Added allowed_admin_pages to CategoryAccess (if missing)');
    } catch (err) {
        console.error('Migration error:', err);
        process.exit(1);
    } finally {
        await client.end();
    }
}

migrate();
