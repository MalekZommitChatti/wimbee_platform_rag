
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function fixToolHref() {
    console.log("Fixing tool href protocol...");
    
    // Find tools that look like external domains but are missing protocols
    const { data: tools, error } = await supabase
        .from('AITool')
        .select('*');

    if (error) {
        console.error("Error fetching tools:", error);
        return;
    }

    for (const tool of tools) {
        if (tool.href && !tool.href.startsWith('/') && !tool.href.startsWith('http')) {
            const newHref = `https://${tool.href}`;
            console.log(`Updating ${tool.name}: ${tool.href} -> ${newHref}`);
            
            const { error: updateError } = await supabase
                .from('AITool')
                .update({ href: newHref })
                .eq('id', tool.id);
            
            if (updateError) {
                console.error(`Error updating tool ${tool.id}:`, updateError);
            }
        }
    }
    
    console.log("Done.");
}

fixToolHref();
