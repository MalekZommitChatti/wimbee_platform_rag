import os
import json
import logging
from supabase import create_client, Client
from dotenv import load_dotenv
import config

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY")

_supabase: Client = None

def get_supabase():
    global _supabase
    if _supabase is None:
        if not SUPABASE_URL or not SUPABASE_KEY:
            logger.error("[RBAC] SUPABASE_URL or SUPABASE_KEY missing.")
            return None
        _supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    return _supabase

def get_user_allowed_buckets(user_id):
    """
    Fetches the allowed buckets for a user based on their category in Supabase.
    Table: User (id, category)
    Table: CategoryAccess (category, allowed_ask_wimbee)
    """
    if not user_id:
        logger.warning("[RBAC] No user_id provided. Falling back to public.")
        return ["Public Docs"]

    supabase = get_supabase()
    if not supabase:
        return ["Public Docs"]

    try:
        user_res = supabase.from_("User").select("category").eq("id", user_id).execute()

        if not user_res.data:
            user_res = supabase.from_("User").select("category").eq("email", user_id).execute()

        if not user_res.data:
            logger.warning(f"[RBAC] User {user_id} not found. Falling back to public.")
            return ["Public Docs"]

        category = user_res.data[0].get("category")
        if not category:
            logger.warning(f"[RBAC] User {user_id} has no category. Falling back to public.")
            return ["Public Docs"]

        access_res = supabase.from_("CategoryAccess").select("allowed_ask_wimbee").eq("category", category).execute()

        if not access_res.data:
            logger.warning(f"[RBAC] No CategoryAccess found for category '{category}'. Falling back to public.")
            return ["Public Docs"]

        allowed_buckets = access_res.data[0].get("allowed_ask_wimbee", [])

        if isinstance(allowed_buckets, str):
            try:
                allowed_buckets = json.loads(allowed_buckets.replace("'", '"'))
            except json.JSONDecodeError:
                allowed_buckets = [allowed_buckets]

        logger.info(f"[RBAC] User {user_id} ({category}) authorized buckets: {allowed_buckets}")
        return allowed_buckets

    except Exception as e:
        logger.error(f"[RBAC] Error in RBAC check: {e}", exc_info=True)
        return ["Public Docs"]
