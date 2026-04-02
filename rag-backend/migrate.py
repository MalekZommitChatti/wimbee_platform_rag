import os
import psycopg2

DATABASE_URL = "postgresql://postgres.cjqwqcvtebxxwdoqutcv:taG4MhWOCMtG4N53@aws-1-eu-central-1.pooler.supabase.com:6543/postgres"

try:
    print(f"Connecting to {DATABASE_URL[:40]}...")
    conn = psycopg2.connect(DATABASE_URL)
    conn.autocommit = True
    cur = conn.cursor()
    
    print("Executing ChatSession Migration...")
    
    # 1. Create table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS "ChatSession" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
        "title" TEXT NOT NULL DEFAULT 'Nouvelle discussion',
        "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    """)
    
    # 2. Add column (catch error if it already exists)
    try:
        cur.execute("""
        ALTER TABLE "ChatMessage"
        ADD COLUMN "sessionId" UUID REFERENCES "ChatSession"("id") ON DELETE CASCADE;
        """)
        print("Column 'sessionId' added successfully.")
    except Exception as e:
        print(f"Notice on altering column (may already exist): {e}")

    # 3. Clean orphans
    try:
        cur.execute("""
        DELETE FROM "ChatMessage" WHERE "sessionId" IS NULL;
        """)
        print(f"Deleted orphaned chat messages: {cur.rowcount} rows affected.")
    except Exception as e:
        print(f"Notice on deletion: {e}")
        
    print("Migration finished successfully!")
    cur.close()
    conn.close()

except Exception as e:
    import traceback
    traceback.print_exc()
