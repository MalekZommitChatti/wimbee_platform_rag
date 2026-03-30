
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function createUser() {
    console.log("Creating normal user...");
    
    const normalUser = {
        id: crypto.randomUUID(),
        email: 'user@wimbee.com',
        password: 'user', // Match your plain text auth logic
        name: 'Normal User',
        role: 'user',
        jobTitle: 'Team Member',
        image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=user',
        updatedAt: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from('User')
        .insert([normalUser])
        .select();

    if (error) {
        console.error("Error creating user:", error);
        return;
    }

    console.log("Successfully created user:", data);
}

createUser();
