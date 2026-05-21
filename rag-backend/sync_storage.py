import os
import requests
from supabase import create_client, Client
from dotenv import load_dotenv
from rag.indexer import index_folder
import config

# Load environment variables
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
DOCUMENTS_PATH = config.DOCUMENTS_PATH

if not SUPABASE_URL or not SUPABASE_KEY:
    print("Error: SUPABASE_URL or SUPABASE_KEY not found in environment.")
    exit(1)

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Sync all buckets defined in config
def sync_bucket():
    print(f"Starting sync from Supabase Storage (URL: {SUPABASE_URL})...")
    
    for bucket_name, collection_name in config.FOLDER_COLLECTIONS.items():
        local_dir = os.path.join(DOCUMENTS_PATH, bucket_name)
        os.makedirs(local_dir, exist_ok=True)
        
        print(f"Scanning Supabase Bucket: '{bucket_name}'...")
        
        try:
            # List files in the root of the bucket
            res = supabase.storage.from_(bucket_name).list()
            
            if not res:
                print(f"  [SKIP] No files found in bucket '{bucket_name}'.")
                continue

            for file_info in res:
                file_name = file_info['name']
                if file_name == '.emptyFolderPlaceholder' or file_info.get('metadata') is None:
                    continue
                
                local_file_path = os.path.join(local_dir, file_name)
                
                # Check if file exists locally
                if os.path.exists(local_file_path):
                    continue
                
                print(f"  [DOWNLOADING] {file_name} from {bucket_name} to {local_file_path}...")
                
                # Download file
                try:
                    with open(local_file_path, 'wb+') as f:
                        res_binary = supabase.storage.from_(bucket_name).download(file_name)
                        f.write(res_binary)
                    print(f"  [OK] Saved {file_name}")
                except Exception as e:
                    print(f"  [ERROR] Failed to download {file_name}: {e}")

            # After download completes for a bucket, trigger indexing
            # We pass the bucket name directly since it matches the key in FOLDER_COLLECTIONS
            print(f"Triggering indexing for collection: {collection_name}...")
            index_folder(bucket_name)

        except Exception as e:
            print(f"  [ERROR] Problem accessing bucket '{bucket_name}': {e}")

    # Invalidate both RAG caches so new documents are immediately visible.
    # Without this, cached retrieval results and cached answers would serve
    # stale data for up to 30 minutes after new documents are indexed.
    try:
        from rag.retriever import clear_rag_cache, clear_answer_cache
        clear_rag_cache()
        clear_answer_cache()
        print("[CACHE] Retrieval + Answer caches invalidated after sync.")
    except Exception as e:
        print(f"[CACHE] Cache invalidation failed (non-fatal): {e}")

    print("\n[DONE] Synchronization and Indexing complete.")

if __name__ == "__main__":
    sync_bucket()
