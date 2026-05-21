import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("Error: credentials not found.")
    exit(1)

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

def list_tables():
    print(f"Checking tables at {SUPABASE_URL}...")
    
    # Try common table names to see which ones respond
    tables_to_check = ["ChatSession", "chat_session", "ChatMessage", "chat_message", "User", "user"]
    
    for table in tables_to_check:
        try:
            res = supabase.from_(table).select('count', count='exact').limit(1).execute()
            print(f"[OK] Table '{table}' exists.")
        except Exception as e:
            if "not found" in str(e).lower() or "cache" in str(e).lower():
                print(f"[MISSING] Table '{table}' not found.")
            else:
                print(f"[ERROR] Table '{table}': {e}")

if __name__ == "__main__":
    list_tables()
