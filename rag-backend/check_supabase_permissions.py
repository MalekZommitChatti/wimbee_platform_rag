import os
from supabase import create_client, Client
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("Error: SUPABASE_URL or SUPABASE_KEY not found in environment.")
    exit(1)

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def check_permissions():
    try:
        res = supabase.from_("CategoryAccess").select("*").execute()
        print("--- Current Role Permissions in Supabase ---")
        for row in res.data:
            print(f"Category: {row['category']}")
            print(f"  Allowed Ask Wimbee: {row['allowed_ask_wimbee']}")
    except Exception as e:
        print(f"Error accessing Supabase: {e}")

if __name__ == "__main__":
    check_permissions()
