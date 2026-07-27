import os
import sys
import re
import json
import hashlib
import logging

from flask import Flask, request, jsonify, Response, stream_with_context
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

from rag.retriever import retrieve, is_reformat_only, clear_answer_cache
from rag.generator import generate_answer
from memory import get_memory, save_memory, clear_memory, health_check, get_redis
from rbac import get_user_allowed_buckets
import config

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)
app.config["MAX_CONTENT_LENGTH"] = 55 * 1024 * 1024  # 55 MB — matches Next.js upload limit


# ── Long-form query detection ─────────────────────────────────────────────────
# Used to decide whether to fetch more chunks from ChromaDB (top_k=20 vs default 8).
# Detects word-count requests ("en plus de 1000 mots") and explicit summary keywords.
# The LLM decides the actual output format — this only affects retrieval depth.
_LONG_FORM_QUERY_RE = re.compile(
    r'(?:en\s+)?(?:plus\s+de|au\s+moins|minimum)\s*\d+\s*mots?'
    r'|(?:in\s+)?(?:more\s+than|at\s+least)\s*\d+\s*words?'
    r'|\brésume\b|\bsummarize\b|\bsummary\b|\bsynthèse\b|\brésumer\b',
    re.IGNORECASE
)


# ── Answer Cache (Redis) ──────────────────────────────────────────────────────
# Caches fully generated answers for identical queries on fresh sessions.
# Condition: only cache when there is no conversation history — follow-up
# questions depend on context so they must always go through the full pipeline.
# Cache is invalidated when sync_bucket() runs (new documents indexed).

def _answer_cache_key(query: str, allowed_collections: list) -> str:
    collections_str = ",".join(sorted(allowed_collections))
    raw = f"{query.lower().strip()}:{collections_str}"
    return f"rag:answer:{hashlib.sha256(raw.encode()).hexdigest()}"


def _get_cached_answer(query: str, allowed_collections: list) -> dict | None:
    try:
        r = get_redis()
        key = _answer_cache_key(query, allowed_collections)
        cached = r.get(key)
        if cached:
            logger.info(f"[ANSWER CACHE] Hit for query: '{query[:50]}'")
            return json.loads(cached)
    except Exception as e:
        logger.debug(f"[ANSWER CACHE] Read failed: {e}")
    return None


def _set_cached_answer(query: str, allowed_collections: list, result: dict) -> None:
    try:
        r = get_redis()
        key = _answer_cache_key(query, allowed_collections)
        ttl = getattr(config, "RAG_ANSWER_CACHE_TTL", 1800)
        r.setex(key, ttl, json.dumps(result))
        logger.info(f"[ANSWER CACHE] Stored for query: '{query[:50]}'")
    except Exception as e:
        logger.debug(f"[ANSWER CACHE] Write failed: {e}")



@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json()
    if not data or not data.get("query", "").strip():
        return jsonify({"error": "No query provided"}), 400

    query      = data["query"].strip()
    user_id    = data.get("user_id")
    session_id = data.get("session_id")
    
    # RBAC: Fetch authorized collections from Supabase based on user category
    # This overrides any 'allowed_collections' passed from the frontend for security.
    allowed_collections = get_user_allowed_buckets(user_id)
    
    # 1. Load history: Prioritize Redis (Hot Cache) over Supabase (Fallback)
    redis_memory = get_memory(user_id, session_id) if user_id else {"buffer": [], "summary": ""}
    
    if redis_memory.get("buffer"):
        logger.info(f"[API CHAT] Using REDIS memory ({len(redis_memory['buffer'])} messages) for session {session_id}")
        history = redis_memory["buffer"]
        summary = redis_memory.get("summary", "")
    else:
        history = data.get("history", [])
        summary = ""
        logger.info(f"[API CHAT] Redis empty/expired. Using SUPABASE history ({len(history)} messages) for session {session_id}")

    logger.info(f"[API CHAT] Query: '{query}' | User: {user_id} | Session: {session_id} | Collections: {allowed_collections}")
    if summary:
        logger.info(f"[API CHAT] Loaded Summary: {len(summary)} chars")

    try:
        stream = request.args.get("stream", "false").lower() == "true"
        collection_names = [config.ALIASES.get(k, k) for k in allowed_collections]

        # ── Reformat-only detection ───────────────────────────────────────────
        # Pure performance optimisation: skip ChromaDB retrieval when the user
        # only wants to change the presentation of the previous answer.
        reformat_only = is_reformat_only(query)
        if reformat_only:
            logger.info(f"[API CHAT] Reformat-only request detected — will skip retrieval.")

        # ── Answer cache check (fresh sessions only, no reformat) ─────────────
        # Skip cache if: there is history (follow-up questions need live context),
        # or it's a reformat-only request (result depends on previous answer in state).
        cacheable = not history and not reformat_only
        if cacheable:
            cached_result = _get_cached_answer(query, allowed_collections)
            if cached_result:
                if stream:
                    def cached_stream():
                        yield json.dumps({"type": "metadata", "sources": cached_result["sources"], "chunks_used": cached_result.get("chunks_used", 0), "has_context": True}) + "\n"
                        yield json.dumps({"type": "chunk", "text": cached_result["answer"]}) + "\n"
                    cached_resp = Response(
                        stream_with_context(cached_stream()),
                        mimetype="application/x-ndjson",
                        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache, no-transform"},
                    )
                    if user_id:
                        @cached_resp.call_on_close
                        def _save_cached_memory():
                            save_memory(user_id, query, cached_result["answer"], session_id)
                    return cached_resp
                else:
                    if user_id:
                        save_memory(user_id, query, cached_result["answer"], session_id)
                    return jsonify(cached_result)

        # ── Reformat-only path: no retrieval needed ───────────────────────────
        reformat_content = None
        if reformat_only:
            last_bot = next(
                (m["content"] for m in reversed(history) if m.get("role") in ("model", "assistant")),
                None
            )
            if last_bot:
                reformat_content = last_bot
                logger.info(f"[API CHAT] Reformat-only request — skipping retrieval, reshaping last answer.")
                chunks = []
            else:
                logger.info(f"[API CHAT] Reformat-only but no previous answer found — falling back to normal RAG.")
                reformat_only = False

        # ── Normal RAG path ───────────────────────────────────────────────────
        if not reformat_only:
            # Fetch more chunks for long-form requests (summaries, word-count targets)
            # so the model has enough material to write a complete response.
            retrieval_top_k = 20 if _LONG_FORM_QUERY_RE.search(query) else None
            chunks = retrieve(query, allowed_collections, history=history, top_k=retrieval_top_k, user_id=user_id)

        result_gen = generate_answer(
            query,
            chunks,
            history=history,
            authorized_collections=collection_names,
            stream=stream,
            summary=summary,
            reformat_content=reformat_content,
        )

        if stream:
            # Use mutable containers so the generator and call_on_close closure share state.
            _answer_parts: list[str] = []
            _meta_holder:  list[dict] = [{}]

            def generate():
                for item in result_gen:
                    if item.get("type") == "metadata":
                        _meta_holder[0] = item
                    elif item.get("type") == "chunk":
                        _answer_parts.append(item.get("text", ""))
                    yield json.dumps(item) + "\n"

            stream_resp = Response(
                stream_with_context(generate()),
                mimetype="application/x-ndjson",
                headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache, no-transform"},
            )

            @stream_resp.call_on_close
            def _persist():
                full_answer = "".join(_answer_parts)
                result_meta = _meta_holder[0]
                if user_id:
                    save_memory(user_id, query, full_answer, session_id)
                if cacheable and result_meta.get("has_context") and full_answer:
                    _set_cached_answer(query, allowed_collections, {
                        "answer": full_answer,
                        "sources": result_meta.get("sources", []),
                        "has_context": True,
                        "chunks_used": result_meta.get("chunks_used", 0),
                    })

            return stream_resp
        else:
            result = generate_answer(
                query,
                chunks,
                history=history,
                authorized_collections=collection_names,
                stream=False,
                summary=summary,
                reformat_content=reformat_content,
            )
            if user_id:
                save_memory(user_id, query, result["answer"], session_id)
            # Cache the answer for future identical fresh-session queries
            if cacheable and result.get("has_context") and result.get("answer"):
                _set_cached_answer(query, allowed_collections, {
                    "answer": result["answer"],
                    "sources": result["sources"],
                    "has_context": True,
                    "chunks_used": result.get("chunks_used", 0),
                })
            return jsonify({
                "answer": result["answer"],
                "sources": result["sources"],
                "has_context": result["has_context"]
            })
    except Exception as e:
        logger.error(f"[API CHAT] Unhandled error: {e}", exc_info=True)
        return jsonify({"error": "Internal server error"}), 500

@app.route("/api/sync", methods=["POST"])
def sync():
    try:
        from sync_storage import sync_bucket
        sync_bucket()
        return jsonify({"status": "success", "message": "Synchronization complete"})
    except Exception as e:
        logger.error(f"[API SYNC] Error: {e}", exc_info=True)
        return jsonify({"error": "Sync failed"}), 500

@app.route("/api/clear_memory", methods=["POST"])
def clear_memory_route():
    data = request.get_json()
    user_id = data.get("user_id")
    session_id = data.get("session_id")
    if user_id:
        clear_memory(user_id, session_id)
        sess_desc = f"session {session_id}" if session_id else "all sessions"
        return jsonify({"status": "success", "message": f"Redis memory cleared for {sess_desc}"})
    return jsonify({"error": "No user_id provided"}), 400

@app.route("/api/user_buckets", methods=["POST"])
def user_buckets():
    """
    Returns the list of Supabase buckets (with display names) the calling user
    is allowed to write to. Used by the frontend to populate the bucket-selection
    modal before a PDF upload.
    """
    data = request.get_json() or {}
    user_id = data.get("user_id")

    allowed = get_user_allowed_buckets(user_id)   # e.g. ["Public Docs", "HR Data"]

    seen = set()
    buckets = []
    for key in allowed:
        # Resolve short alias → full bucket name (e.g. "rh" → "HR Data")
        full_name = config.ALIASES.get(key, key)
        if full_name in config.FOLDER_COLLECTIONS and full_name not in seen:
            seen.add(full_name)
            buckets.append({
                "bucket_name":  full_name,                          # Supabase bucket
                "collection":   config.FOLDER_COLLECTIONS[full_name],  # ChromaDB collection
                "display_name": full_name,
            })

    return jsonify({"buckets": buckets})


@app.route("/api/document_url", methods=["GET"])
def document_url():
    """
    Return a short-lived Supabase signed URL for a document so the user
    can open it directly from the source chip in the chat UI.

    Query params: filename, bucket, user_id
    RBAC: the user must have access to the requested bucket.
    """
    filename = request.args.get("filename", "").strip()
    bucket   = request.args.get("bucket",   "").strip()
    user_id  = request.args.get("user_id",  "").strip()

    if not filename or not bucket or not user_id:
        return jsonify({"error": "filename, bucket, and user_id are required"}), 400

    # RBAC — verify the user is allowed to read from this bucket
    allowed      = get_user_allowed_buckets(user_id)
    allowed_full = {config.ALIASES.get(k, k) for k in allowed}
    if bucket not in allowed_full:
        logger.warning(f"[DOC_URL] {user_id} tried to access '{bucket}/{filename}' — denied.")
        return jsonify({"error": "Access denied"}), 403

    try:
        from supabase import create_client as _sb_create
        _sb = _sb_create(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))
        # Signed URL valid for 1 hour
        resp = _sb.storage.from_(bucket).create_signed_url(filename, 3600)
        url  = resp.get("signedURL") or resp.get("signedUrl") or ""
        if not url:
            return jsonify({"error": "Could not generate a signed URL for this file"}), 404
        return jsonify({"url": url})
    except Exception as e:
        logger.error(f"[DOC_URL] Failed to sign URL for '{bucket}/{filename}': {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/extract_document_text", methods=["POST"])
def extract_document_text():
    """
    Extract raw text from a user-uploaded PDF without saving or indexing it.
    Used by the inline-attachment feature: the text is passed directly to the
    LLM as one-shot context and is never stored in ChromaDB or Supabase.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    if not file or not file.filename:
        return jsonify({"error": "Empty file"}), 400
    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF files are supported"}), 400

    try:
        file_bytes = file.read()
        from rag.indexer import extract_text_by_page

        import tempfile, os as _os
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name

        try:
            pages = extract_text_by_page(tmp_path)
        finally:
            _os.unlink(tmp_path)

        if not pages:
            return jsonify({"error": "Could not extract text — the PDF may be empty or image-only."}), 422

        full_text = "\n\n".join(
            f"[Page {p['page']}]\n{p['text']}" for p in pages
        )
        return jsonify({
            "text":  full_text,
            "pages": len(pages),
            "chars": len(full_text),
        })

    except Exception as e:
        logger.error(f"[EXTRACT] Failed to extract PDF text: {e}", exc_info=True)
        return jsonify({"error": f"Extraction failed: {str(e)}"}), 500


def _extract_spreadsheet_pages(file_path: str, ext: str) -> list[dict]:
    """
    Convert an Excel (.xlsx / .xls) or CSV file into the same
    [{page: int, text: str}] format that extract_text_by_page() returns
    for PDFs.  Each worksheet becomes one "page".

    The text is rendered as CSV so the LLM sees column names and values
    in a compact, structured way that survives normal chunking.
    """
    try:
        import pandas as pd
    except ImportError:
        logger.error("[UPLOAD] pandas is not installed — run: pip install pandas openpyxl xlrd")
        return []

    pages: list[dict] = []

    try:
        if ext == ".csv":
            # Try UTF-8 first; fall back to latin-1 for Windows-exported CSVs
            try:
                df = pd.read_csv(file_path, encoding="utf-8")
            except UnicodeDecodeError:
                df = pd.read_csv(file_path, encoding="latin-1")

            if not df.empty:
                text = f"[Fichier CSV : {os.path.basename(file_path)}]\n\n" + df.to_csv(index=False)
                pages.append({"page": 1, "text": text})

        else:  # .xlsx / .xls
            xl = pd.ExcelFile(file_path)
            for sheet_idx, sheet_name in enumerate(xl.sheet_names, start=1):
                df = xl.parse(sheet_name, header=0)
                # Drop completely empty rows/columns to keep chunks clean
                df.dropna(how="all", inplace=True)
                df.dropna(axis=1, how="all", inplace=True)
                if df.empty:
                    continue
                text = f"[Feuille : {sheet_name}]\n\n" + df.to_csv(index=False)
                pages.append({"page": sheet_idx, "text": text})

    except Exception as e:
        logger.error(f"[UPLOAD] Spreadsheet extraction failed for '{file_path}': {e}", exc_info=True)

    return pages


@app.route("/api/upload_document", methods=["POST"])
def upload_document():
    """
    Receive a PDF from the chat UI:
      1. Upload it to the user-selected Supabase bucket (same bucket the user
         already has read access to, so RBAC is consistent).
      2. Save a local copy so sync_bucket() won't re-download it next run.
      3. Index it immediately into the matching ChromaDB collection.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file        = request.files["file"]
    user_id     = request.form.get("user_id", "").strip()
    bucket_name = request.form.get("bucket_name", "").strip()   # e.g. "HR Data"

    _SUPPORTED_EXT = {".pdf", ".xlsx", ".xls", ".csv"}
    if not file or not file.filename:
        return jsonify({"error": "Empty file"}), 400
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in _SUPPORTED_EXT:
        return jsonify({"error": "Unsupported format. Accepted: PDF, Excel (.xlsx / .xls), CSV"}), 400
    if not user_id:
        return jsonify({"error": "user_id is required"}), 400
    if not bucket_name:
        return jsonify({"error": "bucket_name is required"}), 400

    # Resolve bucket → ChromaDB collection (validates the bucket is known)
    collection_name = config.FOLDER_COLLECTIONS.get(bucket_name)
    if not collection_name:
        return jsonify({"error": f"Unknown bucket '{bucket_name}'"}), 400

    # Verify the user actually has access to this bucket (RBAC enforcement)
    allowed = get_user_allowed_buckets(user_id)
    allowed_full = {config.ALIASES.get(k, k) for k in allowed}
    if bucket_name not in allowed_full:
        logger.warning(f"[UPLOAD] User {user_id} tried to upload to '{bucket_name}' — not authorised.")
        return jsonify({"error": "You do not have permission to upload to this bucket"}), 403

    filename   = os.path.basename(file.filename)   # sanitise path traversal
    file_bytes = file.read()

    # ── 1. Upload to the correct Supabase bucket ──────────────────────────────
    try:
        from supabase import create_client as _sb_create
        _sb = _sb_create(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))
        _MIME = {
            ".pdf":  "application/pdf",
            ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ".xls":  "application/vnd.ms-excel",
            ".csv":  "text/csv",
        }
        _sb.storage.from_(bucket_name).upload(
            path=filename,
            file=file_bytes,
            file_options={"content-type": _MIME.get(ext, "application/octet-stream"), "upsert": "true"},
        )
        logger.info(f"[UPLOAD] Saved '{filename}' to Supabase bucket '{bucket_name}'")
    except Exception as e:
        logger.warning(f"[UPLOAD] Supabase upload skipped (non-fatal): {e}")

    # ── 2. Save locally so sync_bucket() skips it on the next run ─────────────
    local_dir  = os.path.join(config.DOCUMENTS_PATH, bucket_name)
    os.makedirs(local_dir, exist_ok=True)
    local_path = os.path.join(local_dir, filename)
    with open(local_path, "wb") as lf:
        lf.write(file_bytes)

    # ── 3. Index into the correct ChromaDB collection ─────────────────────────
    try:
        import hashlib as _hashlib
        from rag.indexer import (
            extract_text_by_page, chunk_text,
            get_gemini_ef, get_chroma_client, upsert_with_retry,
        )
        from rag.retriever import clear_rag_cache, clear_answer_cache

        # ── Extract text — PDF vs Excel/CSV ──────────────────────────────────
        if ext == ".pdf":
            pages = extract_text_by_page(local_path)
        else:
            pages = _extract_spreadsheet_pages(local_path, ext)

        if not pages:
            os.unlink(local_path)
            return jsonify({"error": "Could not extract content — the file may be empty."}), 422

        client = get_chroma_client()
        ef     = get_gemini_ef()

        collection = client.get_or_create_collection(
            name=collection_name,
            embedding_function=ef,
            metadata={"hnsw:space": "cosine"},
        )

        file_hash              = _hashlib.md5(file_bytes).hexdigest()
        ids, chunks_list, mds  = [], [], []

        for page_data in pages:
            for i, chunk in enumerate(chunk_text(page_data["text"])):
                ids.append(f"{bucket_name}::{filename}::p{page_data['page']}::c{i}")
                chunks_list.append(chunk)
                mds.append({
                    "source":      filename,
                    "folder":      bucket_name,
                    "page":        page_data["page"],
                    "chunk_index": i,
                    "file_hash":   file_hash,
                    "uploaded_by": user_id,   # audit trail only
                })

        for b in range(0, len(ids), 100):
            upsert_with_retry(
                collection,
                ids=ids[b : b + 100],
                documents=chunks_list[b : b + 100],
                metadatas=mds[b : b + 100],
            )

        clear_rag_cache()
        clear_answer_cache()

        unit = "sheets" if ext in {".xlsx", ".xls", ".csv"} else "pages"
        logger.info(
            f"[UPLOAD] '{filename}' → '{bucket_name}' ({collection_name}) — "
            f"{len(chunks_list)} chunks, {len(pages)} {unit} — by {user_id[:30]}"
        )
        return jsonify({
            "status":         "success",
            "filename":       filename,
            "bucket":         bucket_name,
            "pages":          len(pages),
            "pages_label":    unit,    # "pages" or "sheets" — used by the UI
            "chunks_indexed": len(chunks_list),
        })

    except Exception as e:
        logger.error(f"[UPLOAD] Indexing failed for '{filename}': {e}", exc_info=True)
        try:
            os.unlink(local_path)
        except Exception:
            pass
        return jsonify({"error": "Failed to process the PDF. Please try again."}), 500


@app.route("/health", methods=["GET"])
def health():
    status = {"status": "ok"}
    status.update(health_check())
    return jsonify(status)

if __name__ == "__main__":
    # -- [AUTO-SYNC] Startup Sync ---------------------------------------------
    try:
        from sync_storage import sync_bucket
        print("\n" + "="*50)
        print("WIMBEE RAG BACKEND STARTUP")
        print("Step 1: Automatic Sync & Indexing...")
        print("="*50)
        sync_bucket()
        print("="*50)
        print("Step 2: System Ready. Starting Flask Server...")
        print("="*50 + "\n")
    except Exception as e:
        print(f"\n[ERROR] Could not perform startup sync: {e}\n")

    app.run(host="0.0.0.0", port=5001, debug=False)
