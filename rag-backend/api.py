import os
import sys
import re
import json
import hashlib
import logging

from flask import Flask, request, jsonify, Response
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

    query = data["query"].strip()
    user_id = data.get("user_id")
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
                        if user_id:
                            save_memory(user_id, query, cached_result["answer"], session_id)
                    return Response(cached_stream(), mimetype="application/x-ndjson")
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
            chunks = retrieve(query, allowed_collections, history=history, top_k=retrieval_top_k)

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
            def generate():
                full_answer = ""
                result_meta = {}
                for item in result_gen:
                    if item.get("type") == "metadata":
                        result_meta = item
                    elif item.get("type") == "chunk":
                        full_answer += item.get("text", "")
                    yield json.dumps(item) + "\n"
                if user_id:
                    save_memory(user_id, query, full_answer, session_id)
                # Cache the answer for future identical fresh-session queries
                if cacheable and result_meta.get("has_context") and full_answer:
                    _set_cached_answer(query, allowed_collections, {
                        "answer": full_answer,
                        "sources": result_meta.get("sources", []),
                        "has_context": True,
                        "chunks_used": result_meta.get("chunks_used", 0),
                    })

            return Response(generate(), mimetype="application/x-ndjson")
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
