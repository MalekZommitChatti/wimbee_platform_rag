import psycopg2
import os
from dotenv import load_dotenv

load_dotenv("../WimSocialBee/.env")

DATABASE_URL = os.getenv("DIRECT_URL")
if not DATABASE_URL:
    DATABASE_URL = "postgresql://postgres.cjqwqcvtebxxwdoqutcv:taG4MhWOCMtG4N53@aws-1-eu-central-1.pooler.supabase.com:5432/postgres"

# Strip query params
if "?" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?")[0]

print(f"Connecting to: {DATABASE_URL.split('@')[-1]} with SSL...")

try:
    # Add sslmode='require'
    conn = psycopg2.connect(DATABASE_URL, sslmode='require')
    conn.autocommit = True
    cur = conn.cursor()
    
    with open("../WimSocialBee/supabase_session_migration.sql", "r") as f:
        sql = f.read()
    
    print("Executing migration...")
    # Execute as one block
    cur.execute(sql)
    print("Migration successful!")
    
    cur.close()
    conn.close()
except Exception as e:
    print(f"Error: {e}")
