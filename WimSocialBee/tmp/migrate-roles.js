const { Client } = require('pg');

async function migrate() {
    const client = new Client({
        connectionString: process.env.DIRECT_URL,
        ssl: { rejectUnauthorized: false }
    });
    
    try {
        await client.connect();
        console.log("Connected to database");
        
        // 1. Add category to User
        await client.query(`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS category text;`);
        console.log("Added category column to User table");

        // 2. Create CategoryAccess table
        await client.query(`
            CREATE TABLE IF NOT EXISTS "CategoryAccess" (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                category text UNIQUE NOT NULL,
                allowed_tools jsonb DEFAULT '[]'::jsonb,
                allowed_prompts jsonb DEFAULT '[]'::jsonb,
                allowed_subcategories jsonb DEFAULT '[]'::jsonb,
                allowed_ask_wimbee jsonb DEFAULT '[]'::jsonb,
                created_at timestamp with time zone DEFAULT now(),
                updated_at timestamp with time zone DEFAULT now()
            );
        `);
        console.log("Created CategoryAccess table");

        // 3. Seed initial categories if they don't exist
        const categories = [
            "Top Management",
            "Operation",
            "HR",
            "Sales",
            "Finance",
            "Public"
        ];
        
        for (const cat of categories) {
            await client.query(`
                INSERT INTO "CategoryAccess" (category)
                VALUES ($1)
                ON CONFLICT (category) DO NOTHING;
            `, [cat]);
        }
        console.log("Seeded default categories");
        
    } catch (err) {
        console.error("Migration error:", err);
    } finally {
        await client.end();
    }
}

migrate();
