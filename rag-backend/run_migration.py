import psycopg2
import os
from dotenv import load_dotenv

# Load from WimSocialBee/.env
load_dotenv("../WimSocialBee/.env")

# Direct URL usually works better for DDL
DATABASE_URL = os.getenv("DIRECT_URL")
if not DATABASE_URL:
    DATABASE_URL = "postgresql://postgres.cjqwqcvtebxxwdoqutcv:taG4MhWOCMtG4N53@aws-1-eu-central-1.pooler.supabase.com:5432/postgres"

# Strip query params for psycopg2
if "?" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.split("?")[0]

print(f"Connecting to: {DATABASE_URL.split('@')[-1]}")

try:
    conn = psycopg2.connect(DATABASE_URL)
    conn.autocommit = True
    cur = conn.cursor()
    
    with open("../WimSocialBee/supabase_session_migration.sql", "r") as f:
        sql = f.read()
    
    print("Executing migration...")
    # Execute line by line to handle potential errors better
    for statement in sql.split(";"):
        if statement.strip():
            try:
                cur.execute(statement)
                print(f"Executed: {statement[:50].strip()}...")
            except Exception as e:
                print(f"Notice: {e}")
    
    print("Migration finished!")
    
    cur.close()
    conn.close()
except Exception as e:
    print(f"Fatal Error: {e}")
