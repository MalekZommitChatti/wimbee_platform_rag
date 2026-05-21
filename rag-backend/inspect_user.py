import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def inspect_user():
    try:
        res = supabase.from_("User").select("*").limit(1).execute()
        if res.data:
            print("User columns:", res.data[0].keys())
        else:
            print("User table is empty.")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    inspect_user()
