
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function seedUser() {
    console.log("Seeding admin user...");
    
    const adminUser = {
        id: crypto.randomUUID(),
        email: 'admin@wimbee.com',
        password: 'admin', // Plain text as assumed in auth.ts
        name: 'Admin User',
        role: 'admin',
        jobTitle: 'System Administrator',
        image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin',
        updatedAt: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from('User')
        .insert([adminUser])
        .select();

    if (error) {
        console.error("Error seeding user:", error);
        // If it's a "column password does not exist" error, we should know
        return;
    }

    console.log("Successfully seeded user:", data);
}

seedUser();
