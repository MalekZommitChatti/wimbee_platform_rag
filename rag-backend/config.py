import os
from dotenv import load_dotenv

load_dotenv()

# ── API ──────────────────────────────────────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# ── Redis (Chat Memory — Hybrid Summary-Buffer) ──────────────────────────────
REDIS_URL             = os.getenv("REDIS_URL", "redis://localhost:6379/0")
MEMORY_BUFFER_SIZE    = 10    # Last 10 messages verbatim (5 exchanges) — was 6, fewer summarization calls
MEMORY_MAX_MESSAGES   = 20    # Hard cap on buffer before force-trim (safety net)
MEMORY_TTL            = 7200  # Session expires after 2h of inactivity (seconds)
MEMORY_SUMMARY_MODEL  = "gemini-2.5-flash"       # Reliable instruction-following for summarization

# Keep these for any parts still using the OpenAI-style client
OPENAI_API_KEY = GEMINI_API_KEY
OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")

# ── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DOCUMENTS_PATH = os.path.join(BASE_DIR, "documents")
CHROMA_DB_PATH = os.path.join(BASE_DIR, "chroma_db")
DATABASE_PATH = os.path.join(BASE_DIR, "database", "chatbot_v2.db")

# ── Folder/Bucket → ChromaDB collection names ──────────────────────────────────
# Map EXACT Supabase Bucket names to SAFE ChromaDB collection names.
# This map is used by sync_storage.py to list files and by retriever.py for lookups.
FOLDER_COLLECTIONS = {
    "Public Docs":   "public_docs",
    "HR Data":       "hr_data",
    "Company Data":  "company_data",
    "Financials":    "financials",
    "Sales Reports": "sales_reports",
}

# ── Platform Aliases ─────────────────────────────────────────────────────────
# Maps short keys or other variants (from Next.js) to the keys in FOLDER_COLLECTIONS.
ALIASES = {
    "public":        "Public Docs",
    "rh":            "HR Data",
    "hr":            "HR Data",
    "company":       "Company Data",
    "operation":     "Sales Reports",
    "operations":    "Sales Reports",
    "financial":     "Financials",
    "finance":       "Financials",
}

# ── Category → accessible collections (Used for initial context or fallback)
ROLE_PERMISSIONS = {
    "public":    ["Public Docs"],
    "rh":         ["Public Docs", "HR Data", "Company Data"],
    "operation":  ["Public Docs", "Company Data", "Sales Reports", "HR Data"],
    "admin":      ["Public Docs", "HR Data", "Company Data", "Financials", "Sales Reports"],
}

# ── RAG parameters ───────────────────────────────────────────────────────────
CHUNK_SIZE = 1000     # characters — fits ~1-2 full paragraphs
CHUNK_OVERLAP = 200   # enough to not cut a sentence at the boundary
TOP_K = 5                 # number of chunks to retrieve per query

# -- Reranker parameters ------------------------------------------------------
RERANK_MODEL = "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1" # Multilingual reranker supporting French
TOP_K_RETRIEVE = 20    # Initial fetch (semantic search)
TOP_K_GENERATE = 8     # Final pass to LLM (after reranking) — enough to include chunks from multiple documents
EMBEDDING_MODEL = "models/gemini-embedding-001"
GENERATION_MODEL = "gemini-2.5-flash"
SCORE_THRESHOLD = 0.45  # cosine distance — relaxed to allow more French matches through
GENERATION_TEMPERATURE = 0.2   # low = more factual, less creative
MAX_OUTPUT_TOKENS      = 2048 # adjust based on how long your answers should be
MAX_CONTEXT_CHARS      = 12000 # tune up if answers feel incomplete

# ── Chart / image indexing ────────────────────────────────────────────────────
# Minimum image dimensions (px) — smaller images are skipped (icons, logos).
VISION_MIN_IMAGE_PX = 150

# ── Cache TTLs ────────────────────────────────────────────────────────────────
# Documents change only on sync_bucket() runs. Safe to cache longer than 5 min.
RAG_RETRIEVAL_CACHE_TTL = 1800  # 30 min — retrieval results (chunks from ChromaDB)
RAG_ANSWER_CACHE_TTL    = 1800  # 30 min — generated answers (skip generation entirely)
# Both caches are explicitly cleared when sync_bucket() runs.