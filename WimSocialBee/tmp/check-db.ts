import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

async function check() {
  console.log("Checking Like table...")
  const { data: like, error: likeError } = await supabase
    .from('Like')
    .select('*')
    .limit(1)
  
  if (likeError) console.log("Like error:", likeError.message)
  else console.log("Like columns:", like[0] ? Object.keys(like[0]) : "Empty table, cannot determine columns easily")

  console.log("\nChecking Comment table...")
  const { data: comment, error: commentError } = await supabase
    .from('Comment')
    .select('*')
    .limit(1)
  
  if (commentError) console.log("Comment error:", commentError.message)
  else console.log("Comment columns:", comment[0] ? Object.keys(comment[0]) : "Empty table, cannot determine columns easily")
}

check()
