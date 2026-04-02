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

def list_buckets():
    try:
        buckets = supabase.storage.list_buckets()
        print("Available Buckets in Supabase:")
        for b in buckets:
            print(f"- {b.name}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    list_buckets()
