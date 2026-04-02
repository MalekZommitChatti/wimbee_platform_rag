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

def update_permissions():
    try:
        print("Updating HR Permissions to strict isolation...")
        res = supabase.from_("CategoryAccess").update({
            "allowed_ask_wimbee": ["HR Data"]
        }).eq("category", "HR").execute()
        
        print("Updating Operation Permissions to strict isolation...")
        res = supabase.from_("CategoryAccess").update({
            "allowed_ask_wimbee": ["Sales Reports"] # Assuming they just need Sales/Operation logs
        }).eq("category", "Operation").execute()
        
        print("SUCCESS: Permissions updated for strict role-only access.")
    except Exception as e:
        print(f"Error updating Supabase: {e}")

if __name__ == "__main__":
    update_permissions()
