import os
from dotenv import load_dotenv

load_dotenv()

# ── API ──────────────────────────────────────────────────────────────────────
OPENAI_API_KEY = os.getenv("OPENROUTER_API_KEY", os.getenv("OPENAI_API_KEY", ""))
OPENAI_BASE_URL = "https://openrouter.ai/api/v1"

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
CHUNK_SIZE = 800          # characters per chunk
CHUNK_OVERLAP = 100       # characters overlap between chunks
TOP_K = 5                 # number of chunks to retrieve per query
EMBEDDING_MODEL = "openai/text-embedding-3-small"
GENERATION_MODEL = "deepseek/deepseek-chat"
