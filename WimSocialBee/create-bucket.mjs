
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
    console.error("Supabase environment variables missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function createAvatarsBucket() {
    console.log("Checking for 'avatars' bucket...");
    
    const { data: buckets, error: getError } = await supabase.storage.listBuckets();
    
    if (getError) {
        console.error("Error listing buckets:", getError);
        return;
    }

    const avatarsBucket = buckets.find(b => b.name === 'avatars');

    if (avatarsBucket) {
        console.log("'avatars' bucket already exists.");
    } else {
        console.log("'avatars' bucket not found. Creating...");
        const { data, error } = await supabase.storage.createBucket('avatars', {
            public: true,
            allowedMimeTypes: ['image/png', 'image/jpeg', 'image/gif'],
            fileSizeLimit: 2 * 1024 * 1024, // 2MB
        });

        if (error) {
            console.error("Error creating bucket:", error);
            return;
        }
        console.log("Successfully created 'avatars' bucket:", data);
    }
}

createAvatarsBucket();
