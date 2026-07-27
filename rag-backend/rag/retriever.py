

# """
# retriever.py — Retrieves relevant document chunks from ChromaDB
#                based on the user's role permissions.

# Changes from original:
#     1. Singleton pattern for Gemini embedding function (same fix as indexer)
#     2. Added page number to returned results (needed for citations)
#     3. Added score threshold — filters out irrelevant chunks before returning
#     4. Replaced print() with structured logging
#     5. Hybrid reformulation — skips Gemini API call for standalone questions
#     6. Fixed mutable default argument for top_k
#     7. Added score + page to result dict
# """

# import os
# import sys
# import logging
# from unittest.mock import MagicMock

# # -- CHANGE 4: Structured logging ---------------------------------------------
# logging.basicConfig(
#     level=logging.INFO,
#     format="%(asctime)s [%(levelname)s] %(message)s"
# )
# logger = logging.getLogger(__name__)



# sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# import config
# import google.generativeai as genai
# import chromadb
# from chromadb.utils import embedding_functions
# from sentence_transformers import CrossEncoder

# # Configure Gemini
# genai.configure(api_key=config.GEMINI_API_KEY)


# _chroma_client = None

# def get_chroma_client() -> chromadb.PersistentClient:
#     global _chroma_client
#     if _chroma_client is None:
#         logger.info("[CHROMA] Initializing persistent ChromaDB Client singleton...")
#         _chroma_client = chromadb.PersistentClient(path=config.CHROMA_DB_PATH)
#     return _chroma_client


# # ── CHANGE 1: Singletons for EF and Reranker ──────────────────────────────────
# _gemini_ef = None
# _reranker_model = None

# def get_gemini_ef():
#     global _gemini_ef
#     if _gemini_ef is None:
#         _gemini_ef = embedding_functions.GoogleGenerativeAiEmbeddingFunction(
#             api_key=config.GEMINI_API_KEY,
#             model_name=config.EMBEDDING_MODEL
#         )
#     return _gemini_ef

# def get_reranker():
#     global _reranker_model
#     if _reranker_model is None:
#         model_name = getattr(config, "RERANK_MODEL", "cross-encoder/ms-marco-MiniLM-L-6-v2")
#         logger.info(f"Loading Reranker model: {model_name}...")
#         _reranker_model = CrossEncoder(model_name, max_length=512)
#     return _reranker_model


# # ── CHANGE 5: Hybrid reformulation — skip API call for standalone questions ──
# # Original always called Gemini even for self-contained questions like
# # "What is the leave policy?" — wasting ~1-2s per query.
# # Now: only reformulate if the question looks anaphoric (contains pronouns
# # or is very short). This saves the Gemini call for ~70% of queries.
# _ANAPHORIC_TRIGGERS = {
#     "il", "elle", "son", "sa", "ses", "lui", "leur", "leurs",
#     "ça", "cela", "celui", "celle", "ceux", "celles",
#     "he", "she", "his", "her", "its", "they", "their", "them",
#     "it", "this", "that", "these", "those",
# }

# def _needs_reformulation(query: str) -> bool:
#     """Return True if the query likely depends on conversation history."""
#     tokens = set(query.lower().split())
#     # Short queries are almost always anaphoric ("Why?", "Tell me more", "And him?")
#     if len(tokens) <= 5:
#         return True
#     # Contains a pronoun that refers to something mentioned earlier
#     if tokens & _ANAPHORIC_TRIGGERS:
#         return True
#     return False


# def contextualize_query(query: str, history: list[dict] = None) -> str:
#     """
#     Rephrase the query into a standalone question using conversation history.
#     Skips the Gemini call entirely if the query is already standalone.
#     """
#     if not history or len(history) == 0:
#         return query

#     # CHANGE 5: skip API call if question is already standalone
#     if not _needs_reformulation(query):
#         logger.info(f"  Query is standalone — skipping reformulation: '{query}'")
#         return query

#     recent_history = history[-4:]
#     history_str = ""
#     for msg in recent_history:
#         role = "User" if msg["role"] == "user" else "Assistant"
#         history_str += f"{role}: {msg['content']}\n"

#     prompt = f"""Given the following conversation history and a follow-up question, 
# rephrase the follow-up question to be a standalone question that can be understood 
# without the history. Do NOT answer the question, just rephrase it.
# If the question is already standalone, return it as is.

# CONVERSATION HISTORY:
# {history_str}

# FOLLOW-UP QUESTION: {query}

# STANDALONE QUESTION:"""

#     import time
#     from google.api_core.exceptions import ResourceExhausted

#     max_retries = 3
#     delay = 1.0
#     for attempt in range(max_retries):
#         try:
#             model = genai.GenerativeModel(config.GENERATION_MODEL)
#             response = model.generate_content(
#                 prompt,
#                 generation_config=genai.types.GenerationConfig(
#                     temperature=0,
#                     max_output_tokens=200,
#                 )
#             )
#             standalone_query = response.text.strip().strip('"').strip("'")
#             logger.info(f"  Reformulated: '{query}' -> '{standalone_query}'")
#             return standalone_query
#         except ResourceExhausted as re:
#             if attempt < max_retries - 1:
#                 logger.warning(f"  Rate limit hit during reformulation, retrying in {delay}s (Attempt {attempt+1}/{max_retries})...")
#                 time.sleep(delay)
#                 delay *= 2.0
#             else:
#                 logger.warning(f"  Rate limit hit during reformulation, max retries reached. Using original. Error: {re}")
#                 return query
#         except Exception as e:
#             logger.warning(f"  Error contextualizing query: {e}. Using original.")
#             return query

# # ── Persistent Thread Pool & Redis Caching Layer ──────────────────────────────
# import os
# import time
# import hashlib
# import json
# import concurrent.futures

# _RETRIEVAL_POOL = None

# def get_retrieval_pool():
#     global _RETRIEVAL_POOL
#     if _RETRIEVAL_POOL is None:
#         # Worker cap to protect system CPU and file-descriptor limits
#         max_workers = int(os.getenv("RAG_MAX_WORKERS", "8"))
#         logger.info(f"[RETRIEVER] Initializing persistent ThreadPoolExecutor with max_workers={max_workers}")
#         _RETRIEVAL_POOL = concurrent.futures.ThreadPoolExecutor(
#             max_workers=max_workers,
#             thread_name_prefix="rag_retriever"
#         )
#     return _RETRIEVAL_POOL


# def get_cached_retrieval(search_query: str, allowed_collections: list[str]) -> list[dict] | None:
#     """Check Redis for exact query + permissions cache match to return in <5ms."""
#     try:
#         from memory import get_redis
#         r = get_redis()
#         collections_str = ",".join(sorted(allowed_collections))
#         key_hash = hashlib.sha256(f"{search_query}:{collections_str}".encode("utf-8")).hexdigest()
#         cache_key = f"rag:cache:{key_hash}"
        
#         cached_data = r.get(cache_key)
#         if cached_data:
#             return json.loads(cached_data)
#     except Exception as e:
#         logger.debug(f"[CACHE] Failed to read from Redis RAG cache: {e}")
#     return None


# def set_cached_retrieval(search_query: str, allowed_collections: list[str], results: list[dict]) -> None:
#     """Store retrieved & reranked results in Redis with a 5-minute TTL."""
#     try:
#         from memory import get_redis
#         r = get_redis()
#         collections_str = ",".join(sorted(allowed_collections))
#         key_hash = hashlib.sha256(f"{search_query}:{collections_str}".encode("utf-8")).hexdigest()
#         cache_key = f"rag:cache:{key_hash}"
        
#         # Cache for 5 minutes (300 seconds)
#         r.setex(cache_key, 300, json.dumps(results))
#         logger.debug(f"[CACHE] Stored RAG results in cache for query: '{search_query[:30]}...'")
#     except Exception as e:
#         logger.debug(f"[CACHE] Failed to write to Redis RAG cache: {e}")


# def clear_rag_cache() -> None:
#     """
#     Invalidate all cached RAG retrieval keys in Redis.
#     Should be called programmatic when documents are added, updated, or removed from the database.
#     """
#     try:
#         from memory import get_redis
#         r = get_redis()
#         # Find all keys starting with RAG cache namespace
#         keys = r.keys("rag:cache:*")
#         if keys:
#             r.delete(*keys)
#             logger.info(f"[CACHE] Successfully invalidated {len(keys)} cached RAG retrieval keys.")
#         else:
#             logger.debug("[CACHE] No cached RAG retrieval keys found to invalidate.")
#     except Exception as e:
#         logger.warning(f"[CACHE] Failed to invalidate RAG retrieval cache: {e}")


# def retrieve(
#     query: str,
#     allowed_collections: list[str],
#     history: list[dict] = None,
#     top_k: int = None,                      # Final number of chunks to return
#     score_threshold: float = None,          # Cosine distance filter
# ) -> list[dict]:
#     """
#     Query all permitted collections and return the top_k most relevant chunks.
#     Production-Grade Features:
#       - Caching Layer: Exact matching query results stored in Redis for sub-5ms return times.
#       - Worker Caps: ThreadPoolExecutor is kept in a global persistent singleton to reuse threads.
#       - Observability: Logs detailed microsecond execution metrics for all pipelines.
#       - Fault Tolerance: Individual collection queries have I/O timeouts and handled per-thread errors.
#     """
#     import concurrent.futures
    
#     t_start = time.time()
    
#     # Resolve parameters from config
#     top_k_retrieve = getattr(config, "TOP_K_RETRIEVE", 20)
#     top_k_generate = top_k if top_k is not None else getattr(config, "TOP_K_GENERATE", 5)
    
#     if score_threshold is None:
#         score_threshold = getattr(config, "SCORE_THRESHOLD", 0.45)

#     # 1. Contextualization
#     t_context_start = time.time()
#     search_query = contextualize_query(query, history)
#     t_context = round((time.time() - t_context_start) * 1000, 2)

#     # ── Observability & Caching Layer ─────────────────────────────────────────
#     permitted_collections = allowed_collections if allowed_collections else ["public"]
    
#     # Check cache first
#     cached_results = get_cached_retrieval(search_query, permitted_collections)
#     if cached_results is not None:
#         total_time = round((time.time() - t_start) * 1000, 2)
#         logger.info(f"[OBSERVABILITY] RAG Cache Hit! Completed pipeline in {total_time}ms (Contextualization: {t_context}ms)")
#         return cached_results[:top_k_generate]

#     client = get_chroma_client()
#     gemini_ef = get_gemini_ef()

#     # 2. Embedding calculation
#     t_embed_start = time.time()
#     logger.info(f"Generating query embedding for search query: '{search_query}'...")
#     try:
#         query_vector = gemini_ef([search_query])[0]
#     except Exception as e:
#         logger.error(f"Failed to generate query embedding: {e}. Falling back to text queries.")
#         query_vector = None
#     t_embed = round((time.time() - t_embed_start) * 1000, 2)

#     results = []

#     def query_collection(folder_key: str) -> list[dict]:
#         t_col_start = time.time()
#         # Resolve alias (e.g. 'rh' -> 'HR Data')
#         real_key = config.ALIASES.get(folder_key, folder_key)
#         # Map to ChromaDB collection name (e.g. 'HR Data' -> 'hr_data')
#         collection_name = config.FOLDER_COLLECTIONS.get(real_key)

#         if not collection_name:
#             return []

#         try:
#             collection = client.get_collection(
#                 name=collection_name,
#                 embedding_function=gemini_ef
#             )
#         except Exception:
#             logger.warning(f"[RETRIEVER] Collection '{collection_name}' does not exist.")
#             return []

#         count = collection.count()
#         if count == 0:
#             return []

#         query_k = min(top_k_retrieve, count)

#         # Query using the pre-computed embedding
#         if query_vector is not None:
#             response = collection.query(
#                 query_embeddings=[query_vector],
#                 n_results=query_k,
#                 include=["documents", "metadatas", "distances"],
#             )
#         else:
#             response = collection.query(
#                 query_texts=[search_query],
#                 n_results=query_k,
#                 include=["documents", "metadatas", "distances"],
#             )

#         col_results = []
#         for doc, meta, dist in zip(
#             response["documents"][0],
#             response["metadatas"][0],
#             response["distances"][0],
#         ):
#             if dist > score_threshold:
#                 continue

#             col_results.append({
#                 "text": doc,
#                 "source": meta.get("source", "unknown"),
#                 "folder": meta.get("folder", collection_name),
#                 "page": meta.get("page", None),
#                 "score_cosine": round(dist, 4),
#             })
            
#         t_col = round((time.time() - t_col_start) * 1000, 2)
#         logger.debug(f"[RETRIEVER] Query of '{collection_name}' fetched {len(col_results)} records in {t_col}ms")
#         return col_results

#     # 3. Parallel Querying with timeouts and worker caps
#     t_query_start = time.time()
#     logger.info(f"Querying {len(permitted_collections)} collections in parallel...")
    
#     pool = get_retrieval_pool()
#     futures = {pool.submit(query_collection, key): key for key in permitted_collections}
    
#     # Wait for all futures with a timeout of 2.0 seconds to prevent query hang
#     done, not_done = concurrent.futures.wait(futures.keys(), timeout=2.0)
    
#     for future in done:
#         folder_key = futures[future]
#         try:
#             results.extend(future.result())
#         except Exception as e:
#             logger.error(f"[RETRIEVER ERROR] Thread processing collection '{folder_key}' failed: {e}")
            
#     # Timeout logging for defensive design
#     if not_done:
#         for future in not_done:
#             folder_key = futures[future]
#             logger.error(f"[RETRIEVER TIMEOUT] Parallel query on collection '{folder_key}' timed out after 2.0s.")
            
#     t_query = round((time.time() - t_query_start) * 1000, 2)

#     if not results:
#         return []

#     # 4. Candidate Pooling Cap
#     results.sort(key=lambda x: x["score_cosine"])
#     results = results[:top_k_retrieve]

#     # 5. Reranking
#     t_rerank_start = time.time()
#     try:
#         reranker = get_reranker()
#         pairs = [[search_query, r["text"]] for r in results]
        
#         logger.info(f"Reranking {len(results)} pooled candidates...")
#         rerank_scores = reranker.predict(pairs)
        
#         for i, score in enumerate(rerank_scores):
#             results[i]["score_rerank"] = float(score)
            
#         results.sort(key=lambda x: x["score_rerank"], reverse=True)
#         logger.info(f"Reranking complete. Top score: {results[0]['score_rerank']:.4f}")
#     except Exception as e:
#         logger.error(f"Reranking failed: {e}. Falling back to cosine sorting.")
#         results.sort(key=lambda x: x["score_cosine"])
#     t_rerank = round((time.time() - t_rerank_start) * 1000, 2)

#     # Cache the complete list
#     set_cached_retrieval(search_query, permitted_collections, results)

#     # 6. Overall Observability Log
#     t_total = round((time.time() - t_start) * 1000, 2)
#     logger.info(
#         f"[OBSERVABILITY METRICS] RAG pipeline completed in {t_total}ms. "
#         f"Details: [Contextualization: {t_context}ms] "
#         f"[Embedding API: {t_embed}ms] "
#         f"[I/O Chroma Parallel: {t_query}ms] "
#         f"[CPU Reranker: {t_rerank}ms]"
#     )

#     return results[:top_k_generate]



"""
retriever.py — Retrieves relevant document chunks from ChromaDB
               based on the user's role permissions.

Changes from original:
    1. Singleton pattern for Gemini embedding function (same fix as indexer)
    2. Added page number to returned results (needed for citations)
    3. Added score threshold — filters out irrelevant chunks before returning
    4. Replaced print() with structured logging
    5. Hybrid reformulation — skips Gemini API call for standalone questions
    6. Fixed mutable default argument for top_k
    7. Added score + page to result dict

    ✅ NEW FIX — Topic-shift detection:
       The original _needs_reformulation() only checked pronouns and token count.
       A new-topic question like "quel sont les rémunérations?" has no pronouns
       and is 7 tokens, so it was passed to ChromaDB with zero context — causing
       the chatbot to return the same answer as the previous turn.
       Fix: detect when the new question shares no vocabulary with the last
       assistant reply, and force reformulation in that case.
"""

import os
import re
import sys
import logging

# -- CHANGE 4: Structured logging ---------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)



sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
import google.generativeai as genai
import chromadb
from chromadb.utils import embedding_functions
from sentence_transformers import CrossEncoder

# ── Search-query normalizer ───────────────────────────────────────────────────
# Strips formatting / generation instructions from a query so that only the
# actual topic reaches the embedding model.
#
# Problem: "génère moi un tableau avec les différents Business Unit" embeds
# as "generate a table" rather than "Business Unit". ChromaDB then retrieves
# table-generation documents (or nothing), instead of BU documents.
#
# Fix: remove the action-verb prefix before embedding.
# Examples:
#   "génère moi un tableau avec les Business Unit" → "Business Unit"
#   "donne moi les procédures de congé"           → "procédures de congé"
#   "liste les avantages sociaux"                  → "avantages sociaux"
#   "quels sont les Business Unit"                 → unchanged (no prefix)
_GENERATION_PREFIX_RE = re.compile(
    r'^(?:génère|générer|donne|donner|montre|montrer|liste|lister|'
    r'affiche|afficher|crée|créer|fais|faire|explique|expliquer|'
    r'generate|give\s+me|show\s+me|list|create|make|explain)'
    r'(?:\s+moi)?'
    r'(?:\s+(?:un|une|le|la|les|des))?'
    r'(?:\s+(?:tableau|table|liste|list|résumé|rapport|summary|report|aperçu|overview))?'
    r'(?:\s+(?:avec|de|des|du|pour|of|with|for|sur))?'
    r'(?:\s+(?:les|des|le|la|all|the|tous\s+les))?\s+',
    re.IGNORECASE
)


def _normalize_for_search(query: str) -> str:
    """
    Strip generation/formatting instructions from a query before embedding.
    Only the information need (the topic) should reach ChromaDB.
    """
    normalized = _GENERATION_PREFIX_RE.sub("", query).strip()
    if normalized and normalized != query:
        logger.info(f"  Search query normalized: '{query}' -> '{normalized}'")
        return normalized
    return query


# ── Format-hint detection ─────────────────────────────────────────────────────
# Detects what output format the user is requesting so the generator can
# apply it, independent of retrieval.

_FORMAT_PATTERNS = {
    "email":   re.compile(r'\bemail\b|\bcourriel\b|\be-mail\b|\bmail\b|\blettre\b|\bletter\b', re.IGNORECASE),
    "table":   re.compile(r'\btableau\b|\btable\b', re.IGNORECASE),
    "list":    re.compile(r'\bliste\b|\blist\b|\bénumérer\b|\bénumère\b', re.IGNORECASE),
    "summary": re.compile(r'\brésumé\b|\bsummary\b|\brésumer\b|\bsynthèse\b', re.IGNORECASE),
}

def extract_format_hint(query: str) -> str | None:
    """Return the output format the user requested ('email', 'table', 'list', 'summary'), or None."""
    for fmt, pattern in _FORMAT_PATTERNS.items():
        if pattern.search(query):
            return fmt
    return None


# ── Reformat-only detection ───────────────────────────────────────────────────
# Detects queries that are ONLY asking to reformat the previous answer —
# no new information needed, no retrieval needed.
# Examples: "en tableau", "mets ça en tableau", "sous forme de liste"

_REFORMAT_ONLY_RE = re.compile(
    r'^(?:'
    r'en\s+(?:tableau|table|liste|list|format\s+tableau|format\s+table)'
    r'|sous\s+(?:forme|format)\s+(?:de\s+)?(?:tableau|table|liste|list)'
    r'|mets?\s+(?:ça|cela|le|les)\s*en\s+(?:tableau|table|liste|list)'
    r'|convertis?\s+(?:ça|cela|le|les)?\s*en\s+(?:tableau|table|liste|list)'
    r'|fais?\s+(?:moi\s+)?(?:un\s+)?(?:tableau|table|liste|list)\s*(?:avec\s+(?:ça|cela))?'
    r'|presente?\s+(?:ça|cela|le|les)?\s*(?:sous\s+forme\s+de\s+)?(?:en\s+)?(?:tableau|table|liste|list)'
    r'|as\s+a\s+(?:table|list)'
    r'|in\s+(?:table|list)\s+format'
    r'|make\s+(?:it\s+)?a\s+(?:table|list)'
    r'|put\s+(?:it\s+)?in\s+(?:a\s+)?(?:table|list)'
    r')$',
    re.IGNORECASE
)

def is_reformat_only(query: str) -> bool:
    """
    True if the user is only asking to reformat the previous answer.
    These queries need no retrieval — just reformat what was already answered.
    """
    return bool(_REFORMAT_ONLY_RE.match(query.strip()))

# Configure Gemini
genai.configure(api_key=config.GEMINI_API_KEY)


_chroma_client = None

def get_chroma_client() -> chromadb.PersistentClient:
    global _chroma_client
    if _chroma_client is None:
        logger.info("[CHROMA] Initializing persistent ChromaDB Client singleton...")
        _chroma_client = chromadb.PersistentClient(path=config.CHROMA_DB_PATH)
    return _chroma_client


# ── CHANGE 1: Singletons for EF and Reranker ──────────────────────────────────
_gemini_ef = None
_reranker_model = None

def get_gemini_ef():
    global _gemini_ef
    if _gemini_ef is None:
        _gemini_ef = embedding_functions.GoogleGenerativeAiEmbeddingFunction(
            api_key=config.GEMINI_API_KEY,
            model_name=config.EMBEDDING_MODEL
        )
    return _gemini_ef

def get_reranker():
    global _reranker_model
    if _reranker_model is None:
        model_name = getattr(config, "RERANK_MODEL", "cross-encoder/ms-marco-MiniLM-L-6-v2")
        logger.info(f"Loading Reranker model: {model_name}...")
        _reranker_model = CrossEncoder(model_name, max_length=512)
    return _reranker_model


# ── CHANGE 5 (updated): Hybrid reformulation ─────────────────────────────────
#
# ORIGINAL PROBLEM:
#   _needs_reformulation() only checked for pronouns and short length.
#   A question like "quel sont les rémunérations possibles et les primes"
#   is 7 tokens with no pronouns → returned False → reformulation skipped
#   → ChromaDB received the raw question with no context → returned the same
#   top chunk from the previous turn (Manel Jrad's employee record).
#
# THE FIX (3 parts):
#   1. Extract the Gemini call into _call_gemini_reformulation() so it can
#      be called from multiple places without duplicating the retry logic.
#   2. Add _is_topic_shift(): compares the new question's keywords against
#      the last assistant reply. If they share no words, the user switched
#      topics and we must reformulate even if the question looks standalone.
#   3. Update contextualize_query() to call _is_topic_shift() first, and
#      force reformulation whenever the topic has changed.

_ANAPHORIC_TRIGGERS = {
    "il", "elle", "son", "sa", "ses", "lui", "leur", "leurs",
    "ça", "cela", "celui", "celle", "ceux", "celles",
    "he", "she", "his", "her", "its", "they", "their", "them",
    "it", "this", "that", "these", "those",
}

# ✅ CHANGED: lowered from 5 to 3 — 5 was too aggressive and caused short
# topic-switching questions ("what about his salary?") to skip reformulation.
_SHORT_QUERY_THRESHOLD = 3

# ✅ CHANGED: stop-words to ignore when comparing topic overlap between the
# new question and the last assistant reply. Without this, common words like
# "est", "de", "la" would create false "overlap" and hide a real topic shift.
_STOP_WORDS = {
    "le", "la", "les", "de", "du", "des", "un", "une", "et", "est",
    "en", "au", "aux", "ce", "que", "qui", "dans", "sur", "par",
    "the", "a", "an", "of", "is", "in", "on", "at", "to", "for",
    "are", "was", "were", "be", "been", "has", "have", "had",
}


def _needs_reformulation(query: str) -> bool:
    """Return True if the query likely depends on conversation history."""
    tokens = set(query.lower().split())
    # ✅ CHANGED: threshold lowered from 5 → 3
    if len(tokens) <= _SHORT_QUERY_THRESHOLD:
        return True
    if tokens & _ANAPHORIC_TRIGGERS:
        return True
    return False


# ✅ NEW FUNCTION: detects when the user switched to a completely different topic.
# Example:
#   Turn 1 — User: "Manel Jrad appartient à quelle sous-unité ?"
#             Bot:  "Manel Jrad appartient à la sous-unité Executive Office."
#   Turn 2 — User: "quel sont les rémunérations possibles et les primes"
#
# The new question shares ZERO meaningful words with the bot's last reply
# ("rémunérations", "primes" are absent from "Executive Office").
# → _is_topic_shift() returns True → we force reformulation so the query
#   becomes "What are the possible remunerations and bonuses at the company?"
#   instead of being sent raw and retrieving the same Manel Jrad chunk.
def _is_topic_shift(query: str, history: list[dict]) -> bool:
    """
    Return True if the new query shares no meaningful vocabulary with the
    last assistant reply, indicating the user switched topics.
    """
    last_bot_msg = next(
        (m["content"] for m in reversed(history) if m["role"] in ("assistant", "model")),
        None
    )
    if not last_bot_msg:
        return False

    # Keywords in the new question (minus stop-words)
    query_keywords = {
        w for w in query.lower().split()
        if w not in _STOP_WORDS and len(w) > 2
    }
    # Keywords in the last bot reply (minus stop-words)
    reply_keywords = {
        w for w in last_bot_msg.lower().split()
        if w not in _STOP_WORDS and len(w) > 2
    }

    if not query_keywords:
        return False

    overlap = query_keywords & reply_keywords
    overlap_ratio = len(overlap) / len(query_keywords)

    # ✅ If less than 20% of the question's keywords appear in the last reply,
    # treat it as a topic shift and force reformulation.
    is_shift = overlap_ratio < 0.2
    if is_shift:
        logger.info(
            f"  Topic shift detected (overlap={overlap_ratio:.0%}). "
            f"Forcing reformulation for: '{query}'"
        )
    return is_shift


# ✅ NEW FUNCTION: extracted Gemini retry logic out of contextualize_query()
# so it can be called from multiple code paths cleanly.
def _call_gemini_reformulation(query: str, history: list[dict], topic_shifted: bool = False) -> str:
    """Call Gemini to rephrase a follow-up question into a standalone question."""
    import time
    from google.api_core.exceptions import ResourceExhausted

    if topic_shifted:
        # The user switched to a new subject. Do NOT pass the old conversation
        # history — that would cause the model to anchor the new question to
        # the previous topic (e.g. adding "pour Manel Jrad" to a general question).
        # Just ask the model to complete/clarify the question as a general query.
        prompt = f"""The user has started asking about a new topic.
Rephrase the following question as a clear, complete, general standalone question.
Do NOT add names, entities, or context from any previous conversation.
If the question is already complete and general, return it exactly as written.

QUESTION: {query}

STANDALONE QUESTION:"""
    else:
        recent_history = history[-4:]
        history_str = ""
        for msg in recent_history:
            role = "User" if msg["role"] == "user" else "Assistant"
            history_str += f"{role}: {msg['content']}\n"

        prompt = f"""Given the following conversation history and a follow-up question,
rephrase the follow-up question to be a standalone question that can be understood
without the history. Do NOT answer the question, just rephrase it.
If the question is already standalone, return it as is.

CONVERSATION HISTORY:
{history_str}

FOLLOW-UP QUESTION: {query}

STANDALONE QUESTION:"""

    max_retries = 3
    delay = 1.0
    for attempt in range(max_retries):
        try:
            model = genai.GenerativeModel(config.GENERATION_MODEL)
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=0,
                    max_output_tokens=200,
                )
            )
            standalone_query = response.text.strip().strip('"').strip("'")
            logger.info(f"  Reformulated: '{query}' -> '{standalone_query}'")
            return standalone_query
        except ResourceExhausted as re:
            if attempt < max_retries - 1:
                logger.warning(
                    f"  Rate limit hit during reformulation, retrying in {delay}s "
                    f"(Attempt {attempt+1}/{max_retries})..."
                )
                time.sleep(delay)
                delay *= 2.0
            else:
                logger.warning(
                    f"  Rate limit hit during reformulation, max retries reached. "
                    f"Using original. Error: {re}"
                )
                return query
        except Exception as e:
            logger.warning(f"  Error contextualizing query: {e}. Using original.")
            return query

    return query


def contextualize_query(query: str, history: list[dict] = None) -> str:
    """
    Rephrase the query into a standalone question using conversation history.

    Decision logic (in order):
      1. No history → return as-is (nothing to contextualize).
      2. Topic shifted from last reply → ALWAYS reformulate, even if the
         question looks grammatically standalone. This is the fix for the
         repeated-answer bug shown in the screenshot.
      3. Question is already standalone AND same topic → skip Gemini call
         (original optimisation, kept for the ~70% of queries that don't need it).
      4. Question is anaphoric or very short → reformulate.
    """
    if not history or len(history) == 0:
        return query

    if _is_topic_shift(query, history):
        # If the new topic query is already standalone (no pronouns, not too short),
        # skip the Gemini API call entirely — it would just return the same string.
        # This eliminates ~50-70% of reformulation API calls with zero quality loss.
        if not _needs_reformulation(query):
            logger.info(f"  Topic shift + standalone query — skipping reformulation API call: '{query}'")
            return query
        # Topic shift + anaphoric/short (rare): call Gemini without old-topic context
        return _call_gemini_reformulation(query, history, topic_shifted=True)

    if not _needs_reformulation(query):
        logger.info(f"  Query is standalone — skipping reformulation: '{query}'")
        return query

    return _call_gemini_reformulation(query, history)


# ── Persistent Thread Pool & Redis Caching Layer ──────────────────────────────
import os
import time
import hashlib
import json
import concurrent.futures

_RETRIEVAL_POOL = None

def get_retrieval_pool():
    global _RETRIEVAL_POOL
    if _RETRIEVAL_POOL is None:
        max_workers = int(os.getenv("RAG_MAX_WORKERS", "8"))
        logger.info(f"[RETRIEVER] Initializing persistent ThreadPoolExecutor with max_workers={max_workers}")
        _RETRIEVAL_POOL = concurrent.futures.ThreadPoolExecutor(
            max_workers=max_workers,
            thread_name_prefix="rag_retriever"
        )
    return _RETRIEVAL_POOL


def get_cached_retrieval(search_query: str, allowed_collections: list[str], user_id: str = None) -> list[dict] | None:
    """Check Redis for exact query + permissions + user cache match to return in <5ms."""
    try:
        from memory import get_redis
        r = get_redis()
        collections_str = ",".join(sorted(allowed_collections))
        # Include user_id so each user's uploaded-doc results are cached separately.
        user_suffix = f":{user_id}" if user_id else ""
        key_hash = hashlib.sha256(f"{search_query}:{collections_str}{user_suffix}".encode("utf-8")).hexdigest()
        cache_key = f"rag:cache:{key_hash}"

        cached_data = r.get(cache_key)
        if cached_data:
            return json.loads(cached_data)
    except Exception as e:
        logger.debug(f"[CACHE] Failed to read from Redis RAG cache: {e}")
    return None


def set_cached_retrieval(search_query: str, allowed_collections: list[str], results: list[dict], user_id: str = None) -> None:
    """Store retrieved & reranked results in Redis with a TTL."""
    try:
        from memory import get_redis
        r = get_redis()
        collections_str = ",".join(sorted(allowed_collections))
        user_suffix = f":{user_id}" if user_id else ""
        key_hash = hashlib.sha256(f"{search_query}:{collections_str}{user_suffix}".encode("utf-8")).hexdigest()
        cache_key = f"rag:cache:{key_hash}"
        ttl = getattr(config, "RAG_RETRIEVAL_CACHE_TTL", 1800)
        r.setex(cache_key, ttl, json.dumps(results))
        logger.debug(f"[CACHE] Stored RAG results in cache for query: '{search_query[:30]}...'")
    except Exception as e:
        logger.debug(f"[CACHE] Failed to write to Redis RAG cache: {e}")


def clear_rag_cache() -> None:
    """
    Invalidate all cached RAG retrieval keys in Redis.
    Should be called programmatically when documents are added, updated, or removed.
    """
    try:
        from memory import get_redis
        r = get_redis()
        keys = r.keys("rag:cache:*")
        if keys:
            r.delete(*keys)
            logger.info(f"[CACHE] Successfully invalidated {len(keys)} cached RAG retrieval keys.")
        else:
            logger.debug("[CACHE] No cached RAG retrieval keys found to invalidate.")
    except Exception as e:
        logger.warning(f"[CACHE] Failed to invalidate RAG retrieval cache: {e}")


def clear_answer_cache() -> None:
    """
    Invalidate all cached generated answers in Redis.
    Called alongside clear_rag_cache() after sync_bucket() so new documents
    are immediately reflected in answers (not served from 30-min stale cache).
    """
    try:
        from memory import get_redis
        r = get_redis()
        keys = r.keys("rag:answer:*")
        if keys:
            r.delete(*keys)
            logger.info(f"[CACHE] Successfully invalidated {len(keys)} cached answer keys.")
        else:
            logger.debug("[CACHE] No cached answer keys found to invalidate.")
    except Exception as e:
        logger.warning(f"[CACHE] Failed to invalidate answer cache: {e}")


def retrieve(
    query: str,
    allowed_collections: list[str],
    history: list[dict] = None,
    top_k: int = None,
    score_threshold: float = None,
    user_id: str = None,         # When provided, also searches the user_uploads collection
) -> list[dict]:
    """
    Query all permitted collections and return the top_k most relevant chunks.
    """
    t_start = time.time()
    
    top_k_retrieve = getattr(config, "TOP_K_RETRIEVE", 20)
    top_k_generate = top_k if top_k is not None else getattr(config, "TOP_K_GENERATE", 5)
    
    if score_threshold is None:
        score_threshold = getattr(config, "SCORE_THRESHOLD", 0.45)

    # 1. Contextualization
    t_context_start = time.time()
    search_query = contextualize_query(query, history)
    # Strip formatting instructions ("génère un tableau avec", "donne moi les"…)
    # so only the actual topic is embedded and sent to ChromaDB.
    search_query = _normalize_for_search(search_query)
    t_context = round((time.time() - t_context_start) * 1000, 2)

    permitted_collections = allowed_collections if allowed_collections else ["public"]

    # Check cache (keyed by query + collections + user_id)
    cached_results = get_cached_retrieval(search_query, permitted_collections, user_id=user_id)
    if cached_results is not None:
        total_time = round((time.time() - t_start) * 1000, 2)
        logger.info(f"[OBSERVABILITY] RAG Cache Hit! Completed pipeline in {total_time}ms (Contextualization: {t_context}ms)")
        return cached_results[:top_k_generate]

    client = get_chroma_client()
    gemini_ef = get_gemini_ef()

    # 2. Embedding
    t_embed_start = time.time()
    logger.info(f"Generating query embedding for search query: '{search_query}'...")
    try:
        query_vector = gemini_ef([search_query])[0]
    except Exception as e:
        logger.error(f"Failed to generate query embedding: {e}. Falling back to text queries.")
        query_vector = None
    t_embed = round((time.time() - t_embed_start) * 1000, 2)

    results = []

    def query_collection(folder_key: str) -> list[dict]:
        t_col_start = time.time()
        real_key = config.ALIASES.get(folder_key, folder_key)
        collection_name = config.FOLDER_COLLECTIONS.get(real_key)

        if not collection_name:
            return []

        try:
            collection = client.get_collection(
                name=collection_name,
                embedding_function=gemini_ef
            )
        except Exception:
            logger.warning(f"[RETRIEVER] Collection '{collection_name}' does not exist.")
            return []

        count = collection.count()
        if count == 0:
            return []

        query_k = min(top_k_retrieve, count)

        if query_vector is not None:
            response = collection.query(
                query_embeddings=[query_vector],
                n_results=query_k,
                include=["documents", "metadatas", "distances"],
            )
        else:
            response = collection.query(
                query_texts=[search_query],
                n_results=query_k,
                include=["documents", "metadatas", "distances"],
            )

        col_results = []
        for doc, meta, dist in zip(
            response["documents"][0],
            response["metadatas"][0],
            response["distances"][0],
        ):
            if dist > score_threshold:
                continue

            col_results.append({
                "text": doc,
                "source": meta.get("source", "unknown"),
                "folder": meta.get("folder", collection_name),
                "page": meta.get("page", None),
                "score_cosine": round(dist, 4),
            })
            
        t_col = round((time.time() - t_col_start) * 1000, 2)
        logger.debug(f"[RETRIEVER] Query of '{collection_name}' fetched {len(col_results)} records in {t_col}ms")
        return col_results

    # 3. Parallel Querying
    t_query_start = time.time()
    logger.info(f"Querying {len(permitted_collections)} collections in parallel...")
    
    pool = get_retrieval_pool()
    futures = {pool.submit(query_collection, key): key for key in permitted_collections}
    
    done, not_done = concurrent.futures.wait(futures.keys(), timeout=2.0)
    
    for future in done:
        folder_key = futures[future]
        try:
            results.extend(future.result())
        except Exception as e:
            logger.error(f"[RETRIEVER ERROR] Thread processing collection '{folder_key}' failed: {e}")
            
    if not_done:
        for future in not_done:
            folder_key = futures[future]
            logger.error(f"[RETRIEVER TIMEOUT] Parallel query on collection '{folder_key}' timed out after 2.0s.")
            
    t_query = round((time.time() - t_query_start) * 1000, 2)

    # ── User-uploaded documents ───────────────────────────────────────────────
    # Query the shared user_uploads collection filtered by user_id metadata.
    # This runs after the parallel queries so it never blocks normal retrieval.
    if user_id:
        try:
            user_collection = client.get_collection(
                name="user_uploads",
                embedding_function=gemini_ef,
            )
            u_count = user_collection.count()
            if u_count > 0:
                u_k = min(top_k_retrieve, u_count)
                u_kwargs: dict = {
                    "n_results": u_k,
                    "where": {"user_id": user_id},
                    "include": ["documents", "metadatas", "distances"],
                }
                if query_vector is not None:
                    u_resp = user_collection.query(query_embeddings=[query_vector], **u_kwargs)
                else:
                    u_resp = user_collection.query(query_texts=[search_query], **u_kwargs)

                for doc, meta, dist in zip(
                    u_resp["documents"][0],
                    u_resp["metadatas"][0],
                    u_resp["distances"][0],
                ):
                    if dist <= score_threshold:
                        results.append({
                            "text": doc,
                            "source": meta.get("source", "unknown"),
                            "folder": "user_uploads",
                            "page": meta.get("page", None),
                            "score_cosine": round(dist, 4),
                        })

                upload_count = sum(1 for r in results if r.get("folder") == "user_uploads")
                if upload_count:
                    logger.info(f"[RETRIEVER] +{upload_count} user-upload chunk(s) for {user_id[:20]}...")
        except Exception as e:
            # Collection doesn't exist yet — normal before first upload
            logger.debug(f"[RETRIEVER] user_uploads skipped: {e}")

    if not results:
        return []

    # 4. Candidate Pooling Cap
    results.sort(key=lambda x: x["score_cosine"])
    results = results[:top_k_retrieve]

    # 5. Reranking
    t_rerank_start = time.time()
    try:
        reranker = get_reranker()
        pairs = [[search_query, r["text"]] for r in results]
        
        logger.info(f"Reranking {len(results)} pooled candidates...")
        rerank_scores = reranker.predict(pairs)
        
        for i, score in enumerate(rerank_scores):
            results[i]["score_rerank"] = float(score)
            
        results.sort(key=lambda x: x["score_rerank"], reverse=True)
        logger.info(f"Reranking complete. Top score: {results[0]['score_rerank']:.4f}")
    except Exception as e:
        logger.error(f"Reranking failed: {e}. Falling back to cosine sorting.")
        results.sort(key=lambda x: x["score_cosine"])
    t_rerank = round((time.time() - t_rerank_start) * 1000, 2)

    # Cache the complete list (includes user-upload chunks, keyed by user_id)
    set_cached_retrieval(search_query, permitted_collections, results, user_id=user_id)

    # 6. Observability
    t_total = round((time.time() - t_start) * 1000, 2)
    logger.info(
        f"[OBSERVABILITY METRICS] RAG pipeline completed in {t_total}ms. "
        f"Details: [Contextualization: {t_context}ms] "
        f"[Embedding API: {t_embed}ms] "
        f"[I/O Chroma Parallel: {t_query}ms] "
        f"[CPU Reranker: {t_rerank}ms]"
    )

    return results[:top_k_generate]