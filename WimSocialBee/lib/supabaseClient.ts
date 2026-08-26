import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://cjqwqcvtebxxwdoqutcv.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqcXdxY3Z0ZWJ4eHdkb3F1dGN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1Njc4MDAsImV4cCI6MjA4OTE0MzgwMH0.uyVLBc6BTLTLDCY8p1Kt928eBJ0eatC4kOoPvJBZf8c";

export const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    realtime: {
        params: {
            eventsPerSecond: 20
        }
    }
});
