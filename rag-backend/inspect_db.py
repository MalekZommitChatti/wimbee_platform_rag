import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") # Use service role for schema inspection

if not SUPABASE_URL or not SUPABASE_KEY:
    print("Error: credentials not found.")
    exit(1)

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def list_tables():
    # In Supabase, we can use the rpc to query pg_catalog or just try to select from likely names
    # But a better way to check "what tables exist" is often via the SQL editor.
    # Since I can't use SQL editor, I'll try to check the public schema via a common query 
    # or just look at the ChatMessage structure.
    try:
        # Check ChatMessage columns
        res = supabase.from_('ChatMessage').select('*').limit(1).execute()
        if len(res.data) > 0:
            print("ChatMessage columns:", res.data[0].keys())
        else:
            print("ChatMessage table is empty, but exists.")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    list_tables()
