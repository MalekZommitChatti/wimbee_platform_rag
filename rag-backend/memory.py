"""
memory.py — Production-grade Hybrid Summary-Buffer chat memory.

Architecture:
  For each (user_id, session_id) pair, Redis stores TWO keys:
    1. :buffer  — A Redis List of the last N messages VERBATIM (default: 6).
                  These preserve chronological flow so the LLM can resolve
                  pronouns ("he", "it", "that") and follow the immediate thread.
    2. :summary — A Redis String containing a rolling natural-language summary
                  of ALL older messages that have been evicted from the buffer.
                  This gives the LLM infinite long-term context without
                  token bloat or amnesia.

Flow on each save_memory() call:
  1. Push user + model messages into the buffer (LPUSH).
  2. If the buffer exceeds MEMORY_BUFFER_SIZE, pop the oldest messages.
  3. Summarize the popped messages INTO the existing summary using a
     fast/cheap Gemini model (gemini-2.5-flash-lite).
  4. Store the updated summary back into Redis.

Why not Semantic Buffer (Vector Memory)?
  - Our system already performs RAG on company documents. A second semantic
    search on chat history would create "double-RAG noise" — the LLM would
    mix document chunks with chat fragments and potentially hallucinate.
  - Semantic retrieval also breaks chronological flow, making pronoun
    resolution impossible ("Tell me more about *that*" → which "that"?).

Graceful degradation: if Redis is unavailable, all functions return
empty data / no-op silently — the chatbot keeps working without memory.

Usage:
    from memory import get_memory, save_memory, clear_memory
"""

import json
import logging
import redis
import google.generativeai as genai
import config

logger = logging.getLogger(__name__)

genai.configure(api_key=config.GEMINI_API_KEY)


# ── Redis client singleton ────────────────────────────────────────────────────
_redis_client = None


def get_redis() -> redis.Redis:
    """Lazy singleton Redis client. Raises ConnectionError if unreachable."""
    global _redis_client
    if _redis_client is None:
        _redis_client = redis.from_url(
            config.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=2,   # fail fast if Redis is down
            socket_timeout=2,
        )
    return _redis_client


# ── Key helpers ───────────────────────────────────────────────────────────────

def _buffer_key(user_id: str, session_id: str = None) -> str:
    base = f"chat:memory:{user_id}"
    if session_id:
        base += f":{session_id}"
    return f"{base}:buffer"


def _summary_key(user_id: str, session_id: str = None) -> str:
    base = f"chat:memory:{user_id}"
    if session_id:
        base += f":{session_id}"
    return f"{base}:summary"


# ── Summarization engine ─────────────────────────────────────────────────────

def _summarize_into_existing(existing_summary: str, overflow_messages: list[dict]) -> str:
    """
    Use a fast Gemini model to fold overflow messages into the running summary.
    This is the core of the Hybrid Summary-Buffer pattern.

    Args:
        existing_summary: The current rolling summary (may be empty on first overflow).
        overflow_messages: The oldest messages that just got evicted from the buffer.

    Returns:
        An updated summary string that incorporates the new information.
    """
    # Format the overflow messages for the summarizer
    overflow_text = ""
    for msg in overflow_messages:
        role = "Utilisateur" if msg.get("role") == "user" else "Assistant"
        overflow_text += f"{role}: {msg.get('content', '')}\n"

    prompt = f"""Tu es un système de compression de mémoire conversationnelle.

RÉSUMÉ EXISTANT DE LA CONVERSATION:
{existing_summary if existing_summary else "(Aucun résumé précédent — c'est le début de la conversation.)"}

NOUVEAUX MESSAGES À INTÉGRER:
{overflow_text}

INSTRUCTIONS:
- Produis un résumé CONCIS (max 200 mots) qui fusionne le résumé existant avec les nouveaux messages.
- Préserve les FAITS CLÉS: noms, chiffres, décisions, préférences de l'utilisateur.
- Préserve le CONTEXTE: de quoi parle la conversation, quel sujet est en cours.
- Ne répète pas les informations déjà dans le résumé existant.
- Écris en français, au présent.
- NE RÉPONDS PAS aux questions — résume uniquement.

RÉSUMÉ MIS À JOUR:"""

    try:
        model = genai.GenerativeModel(config.MEMORY_SUMMARY_MODEL)
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                temperature=0,
                max_output_tokens=300,
            )
        )
        updated_summary = response.text.strip()
        logger.info(f"[MEMORY] Summary updated ({len(updated_summary)} chars)")
        return updated_summary
    except Exception as e:
        logger.warning(f"[MEMORY] Summarization failed ({e}). Falling back to truncated raw append.")
        # Fallback: just append raw text to avoid losing context entirely
        fallback = existing_summary or ""
        for msg in overflow_messages:
            role = "U" if msg.get("role") == "user" else "A"
            fallback += f" [{role}: {msg.get('content', '')[:100]}]"
        return fallback[:2000]  # Hard cap to prevent unbounded growth


# ── Public API ────────────────────────────────────────────────────────────────

def get_memory(user_id: str, session_id: str = None) -> dict:
    """
    Retrieve the hybrid memory for a user session.

    Returns:
        {
            "buffer":  [{"role": "user/model", "content": "..."}],  # chronological
            "summary": "A rolling summary of older messages..."
        }

    Falls back to {"buffer": [], "summary": ""} if Redis is unreachable.
    """
    try:
        r = get_redis()
        buf_key = _buffer_key(user_id, session_id)
        sum_key = _summary_key(user_id, session_id)

        # Buffer: lrange returns newest-first (LPUSH order), so reverse
        raw = r.lrange(buf_key, 0, config.MEMORY_MAX_MESSAGES - 1)
        buffer = [json.loads(m) for m in reversed(raw)]

        # Summary: a simple string
        summary = r.get(sum_key) or ""

        sess_desc = f"session {session_id[:8]}" if session_id else "global"
        logger.info(
            f"[MEMORY] Loaded {len(buffer)} buffer msgs + "
            f"{len(summary)} char summary for user {user_id[:8]} ({sess_desc})"
        )
        return {"buffer": buffer, "summary": summary}

    except Exception as e:
        logger.warning(f"[MEMORY] Redis read failed ({e}). Using empty memory.")
        return {"buffer": [], "summary": ""}


def save_memory(user_id: str, user_content: str, ai_content: str, session_id: str = None) -> None:
    """
    Save a user ↔ model exchange using the Hybrid Summary-Buffer pattern.
    Uses a session-isolated Redis lock to prevent race conditions during concurrent updates.

    Steps:
      1. LPUSH user + model messages into the buffer.
      2. Check if buffer exceeds MEMORY_BUFFER_SIZE.
      3. If yes: pop oldest messages, summarize them into the rolling summary.
      4. Refresh TTL on both keys.
    """
    try:
        r = get_redis()
        buf_key = _buffer_key(user_id, session_id)
        sum_key = _summary_key(user_id, session_id)
        lock_key = f"chat:lock:{user_id}:{session_id or 'global'}"

        # Acquire a session-isolated Redis lock with a 5-second lease time
        lock = r.lock(lock_key, timeout=5)
        with lock:
            # 1. Push new messages (model first so LPUSH order is correct)
            pipe = r.pipeline()
            pipe.lpush(buf_key, json.dumps({"role": "model", "content": ai_content}))
            pipe.lpush(buf_key, json.dumps({"role": "user",  "content": user_content}))
            pipe.execute()

            # 2. Check if buffer has grown beyond the verbatim window
            buffer_len = r.llen(buf_key)
            buffer_size = config.MEMORY_BUFFER_SIZE

            if buffer_len > buffer_size:
                # 3. Pop overflow messages (oldest ones, from the tail of the list)
                overflow_count = buffer_len - buffer_size
                overflow_raw = []
                for _ in range(overflow_count):
                    popped = r.rpop(buf_key)
                    if popped:
                        overflow_raw.append(popped)

                # Reverse because rpop gives newest-of-the-old first
                overflow_msgs = [json.loads(m) for m in reversed(overflow_raw)]

                # 4. Summarize overflow into the existing summary
                existing_summary = r.get(sum_key) or ""
                updated_summary = _summarize_into_existing(existing_summary, overflow_msgs)
                r.set(sum_key, updated_summary)

                logger.info(
                    f"[MEMORY] Overflow: {overflow_count} msgs summarized. "
                    f"Buffer: {buffer_size}, Summary: {len(updated_summary)} chars"
                )

            # 5. Refresh TTL on both keys
            pipe2 = r.pipeline()
            pipe2.expire(buf_key, config.MEMORY_TTL)
            pipe2.expire(sum_key, config.MEMORY_TTL)
            pipe2.execute()

            sess_desc = f"session {session_id[:8]}" if session_id else "global"
            logger.info(f"[MEMORY] Saved exchange for {user_id[:8]} ({sess_desc}). TTL refreshed.")

    except Exception as e:
        logger.warning(f"[MEMORY] Redis write failed ({e}). Exchange not cached.")


def clear_memory(user_id: str, session_id: str = None) -> None:
    """
    Delete all conversation memory (buffer + summary) for a session.
    Called when the user clicks 'New Chat' or deletes a session.
    """
    try:
        r = get_redis()
        r.delete(_buffer_key(user_id, session_id))
        r.delete(_summary_key(user_id, session_id))
        sess_desc = f"session {session_id[:8]}" if session_id else "global"
        logger.info(f"[MEMORY] Cleared buffer + summary for {user_id[:8]} ({sess_desc})")
    except Exception as e:
        logger.warning(f"[MEMORY] Redis clear failed ({e}).")


def health_check() -> dict:
    """Returns Redis connection status — used by /health endpoint."""
    try:
        get_redis().ping()
        return {"redis": "ok"}
    except Exception as e:
        return {"redis": f"unavailable ({e})"}
