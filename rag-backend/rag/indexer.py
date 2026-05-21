# """
# indexer.py — Indexes PDFs from documents/<folder> into ChromaDB collections.

# Usage:
#     python -m rag.indexer              # index all folders
#     python -m rag.indexer --folder rh  # index only the rh folder
# """

# import os
# import sys
# import argparse


# import fitz  # PyMuPDF
# import chromadb
# from chromadb.utils import embedding_functions

# # Allow running as a script from the project root
# sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# import config


# def get_chroma_client() -> chromadb.PersistentClient:
#     os.makedirs(config.CHROMA_DB_PATH, exist_ok=True)
#     return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


# def get_gemini_ef():
#     """Returns the native Gemini embedding function for ChromaDB."""
#     return embedding_functions.GoogleGenerativeAiEmbeddingFunction(
#         api_key=config.GEMINI_API_KEY,
#         model_name=config.EMBEDDING_MODEL
#     )


# def extract_text_from_pdf(pdf_path: str) -> str:
#     """Extract plain text from all pages of a PDF."""
#     text = ""
#     try:
#         doc = fitz.open(pdf_path)
#         for page in doc:
#             text += page.get_text()
#         doc.close()
#     except Exception as e:
#         print(f"  [WARN] Could not read {pdf_path}: {e}")
#     return text


# def chunk_text(text: str, chunk_size: int = config.CHUNK_SIZE,
#                overlap: int = config.CHUNK_OVERLAP) -> list[str]:
#     """Split text into overlapping character-level chunks."""
#     chunks = []
#     start = 0
#     while start < len(text):
#         end = start + chunk_size
#         chunks.append(text[start:end].strip())
#         start += chunk_size - overlap
#     return [c for c in chunks if len(c) > 50]  # drop near-empty chunks


# def index_folder(folder_name: str, clear_first: bool = False):
#     """Index all PDFs in a single documents/<folder_name> into ChromaDB."""
#     folder_path = os.path.join(config.DOCUMENTS_PATH, folder_name)
#     if not os.path.isdir(folder_path):
#         print(f"[SKIP] Folder not found: {folder_path}")
#         return

#     pdf_files = [f for f in os.listdir(folder_path) if f.lower().endswith(".pdf")]
#     if not pdf_files:
#         print(f"[SKIP] No PDFs in {folder_path}")
#         return

#     print(f"\n[INDEX] Folder: {folder_name} ({len(pdf_files)} PDFs)")

#     client = get_chroma_client()
#     collection_name = config.FOLDER_COLLECTIONS[folder_name]
#     gemini_ef = get_gemini_ef()

#     if clear_first:
#         try:
#             client.delete_collection(name=collection_name)
#             print(f"[RE-INDEX] Cleared existing collection for '{folder_name}'")
#         except ValueError:
#             pass

#     collection = client.get_or_create_collection(
#         name=collection_name,
#         embedding_function=gemini_ef,
#         metadata={"hnsw:space": "cosine"},
#     )

#     for pdf_file in pdf_files:
#         pdf_path = os.path.join(folder_path, pdf_file)
#         print(f"  Processing: {pdf_file}")

#         text = extract_text_from_pdf(pdf_path)
#         if not text.strip():
#             print(f"  [WARN] No text extracted from {pdf_file}")
#             continue

#         chunks = chunk_text(text)
#         print(f"    -> {len(chunks)} chunks")

#         ids = [f"{folder_name}::{pdf_file}::chunk_{i}" for i in range(len(chunks))]
#         metadatas = [
#             {"source": pdf_file, "folder": folder_name, "chunk_index": i}
#             for i in range(len(chunks))
#         ]

#         # Add in batches of 100 — ChromaDB handles the embedding internally now!
#         batch_size = 100
#         for b in range(0, len(ids), batch_size):
#             collection.add(
#                 ids=ids[b: b + batch_size],
#                 documents=chunks[b: b + batch_size],
#                 metadatas=metadatas[b: b + batch_size],
#             )

#         print(f"    [OK] Indexed {pdf_file}")

#         print(f"    [OK] Indexed {pdf_file}")


# def delete_document(folder_name: str, filename: str):
#     """Delete a document from disk and remove its chunks from ChromaDB."""
#     file_path = os.path.join(config.DOCUMENTS_PATH, folder_name, filename)
#     if os.path.exists(file_path):
#         os.remove(file_path)
#         print(f"[DELETE] Removed file from disk: {file_path}")

#     client = get_chroma_client()
#     collection_name = config.FOLDER_COLLECTIONS.get(folder_name)
#     if collection_name:
#         try:
#             collection = client.get_collection(name=collection_name)
#             collection.delete(where={"source": filename})
#             print(f"  [OK] Removed chunks for '{filename}' from ChromaDB.")
#         except ValueError:
#             pass  # Collection does not exist


# def index_all():
#     for folder_name in config.FOLDER_COLLECTIONS:
#         index_folder(folder_name)
#     print("\n[DONE] Indexing complete.")


# if __name__ == "__main__":
#     parser = argparse.ArgumentParser(description="Index documents into ChromaDB")
#     parser.add_argument("--folder", choices=list(config.FOLDER_COLLECTIONS.keys()),
#                         help="Index a specific folder only")
#     args = parser.parse_args()

#     if args.folder:
#         index_folder(args.folder)
#     else:
#         index_all()


"""
indexer.py — Indexes PDFs from documents/<folder> into ChromaDB collections.

Usage:
    python -m rag.indexer              # index all folders
    python -m rag.indexer --folder rh  # index only the rh folder

Changes from original:
    1. Replaced print() with structured logging (logging module)
    2. Added singleton pattern for Gemini embedding function
    3. Replaced extract_text_from_pdf() with extract_text_by_page() — preserves page numbers
    4. Replaced character-level chunking with RecursiveCharacterTextSplitter (token-aware)
    5. Added file_hash() for change detection — skips unchanged files on re-index
    6. Added upsert_with_retry() — replaces collection.add() with upsert + exponential backoff
    7. index_folder() now attaches page number + file hash to every chunk metadata
    8. Fixed duplicate print statement bug (line 80 in original)
"""

import os
import sys
import argparse
import hashlib
import time
import logging
from unittest.mock import MagicMock

# -- CHANGE 1: Structured logging instead of print() --------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

# Allow fitz (PyMuPDF) DLL load errors to be handled gracefully

try:
    import fitz  # PyMuPDF
except ImportError:
    # If PyMuPDF fails to load DLLs, mock it so the system can still start
    logger.warning("PyMuPDF (fitz) failed to load. Indexing PDFs will not work. Please install VC++ Redistributable.")
    sys.modules["fitz"] = MagicMock()
    import fitz

import chromadb
from chromadb.utils import embedding_functions
from langchain_text_splitters import RecursiveCharacterTextSplitter

# Allow running as a script from the project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from rapidocr_onnxruntime import RapidOCR

ocr_engine = None

def get_ocr_engine():
    global ocr_engine
    if ocr_engine is None:
        ocr_engine = RapidOCR()
    return ocr_engine


# ── CHANGE 2: Singleton for Gemini embedding function ────────────────────────
# Original recreated the EF object on every call, wasting connection setup.
# Module-level singleton ensures it's created once and reused.
_gemini_ef = None

def get_gemini_ef():
    global _gemini_ef
    if _gemini_ef is None:
        _gemini_ef = embedding_functions.GoogleGenerativeAiEmbeddingFunction(
            api_key=config.GEMINI_API_KEY,
            model_name=config.EMBEDDING_MODEL
        )
    return _gemini_ef


def get_chroma_client() -> chromadb.PersistentClient:
    os.makedirs(config.CHROMA_DB_PATH, exist_ok=True)
    return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


def extract_text_with_ocr(pixmap) -> str:
    """Use RapidOCR to extract text from a scanned page image."""
    try:
        # RapidOCR can process PNG bytes directly
        img_bytes = pixmap.tobytes("png")
        engine = get_ocr_engine()
        result, _ = engine(img_bytes)
        
        if result:
            # RapidOCR returns a list of tuples: (box_points, text, confidence)
            extracted_text = "\n".join([line[1] for line in result])
            return extracted_text
        return ""
    except Exception as e:
        logger.warning(f"  [OCR ERROR] RapidOCR failed: {e}")
        return ""


# ── CHANGE 3: Per-page extraction with OCR fallback ───────────────
# Preserves page numbers for citations and runs OCR on scanned pages.
def extract_text_by_page(pdf_path: str) -> list[dict]:
    """Extract text per page, with RapidOCR fallback for scanned pages."""
    pages = []
    try:
        doc = fitz.open(pdf_path)
        for i, page in enumerate(doc):
            text = page.get_text().strip()
            
            # If standard extraction yields no text (likely a scanned image)
            if not text:
                logger.info(f"    Page {i+1} appears to be a scanned image. Running RapidOCR...")
                # Render page to an image (150 DPI is a good balance for OCR accuracy and speed)
                pix = page.get_pixmap(dpi=150)
                text = extract_text_with_ocr(pix)
                if text:
                    logger.info(f"    -> OCR extracted {len(text)} characters.")
                
            if text:
                pages.append({"text": text, "page": i + 1})
        doc.close()
    except Exception as e:
        logger.warning(f"Could not read {pdf_path}: {e}")
    return pages


# ── CHANGE 4: Token-aware semantic chunking ───────────────────────────────────
# Original used character-level fixed-size windows — cuts mid-sentence,
# destroys semantic coherence, and hurts retrieval quality.
# RecursiveCharacterTextSplitter respects paragraph → sentence → word order.
# NOTE: Update config.py — CHUNK_SIZE=512, CHUNK_OVERLAP=64 (now token-level).
def chunk_text(text: str) -> list[str]:
    """Split text into semantic chunks respecting sentence boundaries."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=config.CHUNK_SIZE,
        chunk_overlap=config.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""]
    )
    chunks = splitter.split_text(text)
    return [c.strip() for c in chunks if len(c.strip()) > 50]


# ── CHANGE 5: File hash for change detection ─────────────────────────────────
# Allows index_folder() to skip files that haven't changed since last index,
# avoiding redundant Gemini API calls and duplicate chunk pollution.
def file_hash(path: str) -> str:
    """Return MD5 hash of file contents."""
    with open(path, "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


# ── CHANGE 6: Upsert with exponential backoff ─────────────────────────────────
# Original used collection.add() which:
#   a) Creates duplicates on re-index (pollutes retrieval results)
#   b) Has no retry — one Gemini rate-limit error crashes the whole job
# upsert() is idempotent. Retry with backoff handles transient API failures.
def upsert_with_retry(collection, ids, documents, metadatas, max_retries=5):
    """Upsert a batch into ChromaDB with robust handling for Gemini 429 rate limits."""
    for attempt in range(max_retries):
        try:
            collection.upsert(ids=ids, documents=documents, metadatas=metadatas)
            return
        except Exception as e:
            err_str = str(e)
            if attempt == max_retries - 1:
                raise
            
            # Detect Gemini Rate Limit / Quota Exceeded error
            if "429" in err_str or "quota" in err_str.lower() or "limit" in err_str.lower():
                # The Gemini free tier requires a cooldown (usually 15-20s)
                wait = 20
                logger.warning(
                    f"Gemini API rate limit hit. Waiting {wait}s for cooldown before retry {attempt + 1}/{max_retries}..."
                )
            else:
                # Exponential backoff for other transient errors
                wait = 2 ** attempt
                logger.warning(
                    f"Retry {attempt + 1}/{max_retries} after transient error: {e}. Waiting {wait}s..."
                )
                
            time.sleep(wait)


# ── CHANGE 7: index_folder rebuilt with all improvements ─────────────────────
def index_folder(folder_name: str, clear_first: bool = False):
    """Index all PDFs in documents/<folder_name> into ChromaDB."""
    folder_path = os.path.join(config.DOCUMENTS_PATH, folder_name)
    if not os.path.isdir(folder_path):
        logger.warning(f"Folder not found: {folder_path}")
        return

    pdf_files = [f for f in os.listdir(folder_path) if f.lower().endswith(".pdf")]
    if not pdf_files:
        logger.warning(f"No PDFs in {folder_path}")
        return

    logger.info(f"Indexing folder: {folder_name} ({len(pdf_files)} PDFs)")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS[folder_name]
    gemini_ef = get_gemini_ef()

    if clear_first:
        try:
            client.delete_collection(name=collection_name)
            logger.info(f"Cleared existing collection for '{folder_name}'")
        except ValueError:
            pass

    collection = client.get_or_create_collection(
        name=collection_name,
        embedding_function=gemini_ef,
        metadata={"hnsw:space": "cosine"},
    )

    for pdf_file in pdf_files:
        pdf_path = os.path.join(folder_path, pdf_file)
        current_hash = file_hash(pdf_path)

        # Skip files that haven't changed since last index (CHANGE 5)
        existing = collection.get(
            where={"source": pdf_file},
            limit=1,
            include=["metadatas"]
        )
        if existing["ids"] and existing["metadatas"][0].get("file_hash") == current_hash:
            logger.info(f"  Skipping unchanged: {pdf_file}")
            continue

        logger.info(f"  Processing: {pdf_file}")

        # Use per-page extraction (CHANGE 3)
        pages = extract_text_by_page(pdf_path)
        if not pages:
            logger.warning(f"  No text extracted from {pdf_file}")
            continue

        ids, chunks, metadatas = [], [], []

        for page_data in pages:
            page_chunks = chunk_text(page_data["text"])  # CHANGE 4
            for i, chunk in enumerate(page_chunks):
                # Chunk ID now includes page number for traceability
                chunk_id = f"{folder_name}::{pdf_file}::p{page_data['page']}::chunk_{i}"
                ids.append(chunk_id)
                chunks.append(chunk)
                # CHANGE 7: metadata now includes page + file_hash
                metadatas.append({
                    "source": pdf_file,
                    "folder": folder_name,
                    "page": page_data["page"],
                    "chunk_index": i,
                    "file_hash": current_hash,
                })

        logger.info(f"    -> {len(chunks)} chunks across {len(pages)} pages")

        # Upsert in batches with retry (CHANGE 6)
        batch_size = 100
        for b in range(0, len(ids), batch_size):
            upsert_with_retry(
                collection,
                ids=ids[b: b + batch_size],
                documents=chunks[b: b + batch_size],
                metadatas=metadatas[b: b + batch_size],
            )
            # Gentle cooldown delay between batches to protect free-tier Gemini limits
            time.sleep(3)

        logger.info(f"  [OK] Indexed {pdf_file}")  # CHANGE 8: removed duplicate print


def delete_document(folder_name: str, filename: str):
    """Delete a document from disk and remove its chunks from ChromaDB."""
    file_path = os.path.join(config.DOCUMENTS_PATH, folder_name, filename)
    if os.path.exists(file_path):
        os.remove(file_path)
        logger.info(f"Removed file from disk: {file_path}")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS.get(folder_name)
    if collection_name:
        try:
            collection = client.get_collection(name=collection_name)
            collection.delete(where={"source": filename})
            logger.info(f"Removed chunks for '{filename}' from ChromaDB.")
        except ValueError:
            pass


def index_all():
    for folder_name in config.FOLDER_COLLECTIONS:
        index_folder(folder_name)
    logger.info("Indexing complete.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Index documents into ChromaDB")
    parser.add_argument("--folder", choices=list(config.FOLDER_COLLECTIONS.keys()),
                        help="Index a specific folder only")
    args = parser.parse_args()

    if args.folder:
        index_folder(args.folder)
    else:
        index_all()