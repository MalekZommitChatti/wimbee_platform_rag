import psycopg2
import os
from dotenv import load_dotenv

load_dotenv("../WimSocialBee/.env")

# Direct hostname for Supabase
DB_HOST = "db.cjqwqcvtebxxwdoqutcv.supabase.co"
DB_PORT = 5432
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASS = "taG4MhWOCMtG4N53"

try:
    print(f"Attempting DIRECT connection to {DB_HOST}...")
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASS,
        dbname=DB_NAME,
        connect_timeout=10
    )
    conn.autocommit = True
    cur = conn.cursor()
    
    with open("../WimSocialBee/supabase_session_migration.sql", "r") as f:
        sql = f.read()
    
    print("Executing migration...")
    cur.execute(sql)
    print("Migration successful!")
    
    cur.close()
    conn.close()
except Exception as e:
    print(f"Error: {e}")
