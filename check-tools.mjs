
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function checkTools() {
    const { data: tools, error } = await supabase
        .from('AITool')
        .select('*');

    if (error) {
        console.error("Error fetching tools:", error);
        return;
    }

    console.log("Found tools count:", tools?.length);
    if (tools && tools.length > 0) {
        tools.forEach(t => {
            console.log(`- ID: ${t.id}, Name: ${t.name}, Href: ${t.href}`);
        });
    } else {
        console.log("No tools found in 'AITool' table.");
    }
}

checkTools();
