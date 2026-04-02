import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Create a single supabase client for interacting with your database
// We use the service role key because this is for server actions which already
// verify the user session.
export const supabase = createClient(supabaseUrl, supabaseServiceKey)
