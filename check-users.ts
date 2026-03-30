
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl!, supabaseServiceKey!)

async function checkUsers() {
    const { data: users, error } = await supabase
        .from('User')
        .select('*')
        .limit(5);

    if (error) {
        console.error("Error fetching users:", error);
        return;
    }

    console.log("Found users count:", users?.length);
    if (users && users.length > 0) {
        users.forEach(u => {
            console.log(`- Email: ${u.email}, Has Password: ${!!u.password}, Role: ${u.role}`);
        });
    } else {
        console.log("No users found in 'User' table.");
    }
}

checkUsers();
