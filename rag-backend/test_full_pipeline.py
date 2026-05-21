"""
test_full_pipeline.py — Full end-to-end test for the Wimbee RAG chatbot.

Tests (in order):
  1. Redis connection & basic ops
  2. memory.py  → save_memory / get_memory / clear_memory
  3. /health    endpoint (Flask must be running on port 5001)
  4. /api/chat  endpoint — full RAG + Redis memory round-trip
  5. Memory persistence check (the exchange just saved must appear in Redis)
  6. /api/clear_memory endpoint
  7. Memory cleared confirmation

Run BEFORE the Flask server is started to validate Redis alone (steps 1-2),
then run AFTER it is started to validate the full pipeline (steps 3-7).
"""

import json
import os
import sys
import time
import requests
import redis

# ── Config ────────────────────────────────────────────────────────────────────
REDIS_URL   = os.getenv("REDIS_URL", "redis://localhost:6379/0")
API_BASE    = "http://localhost:5001"
TEST_USER   = "test_pipeline_user@wimbee.com"
TEST_QUERY  = "What is Wimbee?"           # simple question — adjust if needed
TEST_COLLECTIONS = ["public"]             # must match a real ChromaDB collection

PASS = "\033[92m✔ PASS\033[0m"
FAIL = "\033[91m✘ FAIL\033[0m"
INFO = "\033[94mℹ INFO\033[0m"

results = []

def check(label: str, success: bool, detail: str = ""):
    icon = PASS if success else FAIL
    msg  = f"  {icon}  {label}"
    if detail:
        msg += f"\n       → {detail}"
    print(msg)
    results.append((label, success))
    return success


# ══════════════════════════════════════════════════════════════════════════════
# 1. REDIS CONNECTION
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 1 — Redis Connection")
print("═"*60)

try:
    r = redis.from_url(REDIS_URL, decode_responses=True,
                       socket_connect_timeout=3, socket_timeout=3)
    r.ping()
    check("Redis ping", True, f"Connected to {REDIS_URL}")
    REDIS_OK = True
except Exception as e:
    check("Redis ping", False, str(e))
    REDIS_OK = False
    print(f"\n  {FAIL}  Redis is unreachable. Steps 2 and 5-6 will be skipped.")
    print("         ▸ Start Redis with:  docker run -d -p 6379:6379 redis:alpine")


# ══════════════════════════════════════════════════════════════════════════════
# 2. MEMORY MODULE
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 2 — memory.py  (save / get / clear)")
print("═"*60)

if REDIS_OK:
    # Import after confirming Redis is up so we get real errors, not silent fallbacks
    sys.path.insert(0, os.path.dirname(__file__))
    try:
        from memory import get_memory, save_memory, clear_memory

        # Clean slate
        clear_memory(TEST_USER)

        # Save one exchange
        save_memory(TEST_USER, "Hello Redis!", "Hello from Wimbee AI!")

        # Retrieve and verify
        history = get_memory(TEST_USER)
        has_user  = any(m["role"] == "user"  and "Hello Redis!" in m["content"] for m in history)
        has_model = any(m["role"] == "model" and "Hello from Wimbee AI!" in m["content"] for m in history)

        check("save_memory  stores user message",  has_user,  f"{len(history)} messages found")
        check("save_memory  stores model message", has_model, f"roles: {[m['role'] for m in history]}")

        # Check TTL was set
        key = f"chat:memory:{TEST_USER}"
        ttl = r.ttl(key)
        check("TTL is set (> 0)", ttl > 0, f"TTL = {ttl}s")

        # Clear
        clear_memory(TEST_USER)
        history_after = get_memory(TEST_USER)
        check("clear_memory empties history", len(history_after) == 0,
              f"{len(history_after)} messages remain")

    except Exception as e:
        check("memory.py import/ops", False, str(e))
else:
    print(f"  {INFO}  Skipped (Redis not available).")


# ══════════════════════════════════════════════════════════════════════════════
# 3. FLASK /health
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 3 — Flask /health endpoint")
print("═"*60)

FLASK_OK = False
try:
    resp = requests.get(f"{API_BASE}/health", timeout=5)
    data = resp.json()
    flask_up = resp.status_code == 200
    check("Flask server reachable", flask_up, f"HTTP {resp.status_code}")

    if flask_up:
        FLASK_OK = True
        redis_status = data.get("redis", "missing")
        check("Redis reported healthy by /health",
              redis_status == "ok",
              f'redis = "{redis_status}"')
        print(f"  {INFO}  Full health payload: {json.dumps(data, indent=4)}")

except requests.exceptions.ConnectionError:
    check("Flask server reachable", False,
          "ConnectionError — is the server running? (`python api.py`)")
except Exception as e:
    check("Flask server reachable", False, str(e))


# ══════════════════════════════════════════════════════════════════════════════
# 4. /api/chat — Full RAG round-trip
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 4 — /api/chat  (RAG + memory write)")
print("═"*60)

ai_answer = None
if FLASK_OK:
    payload = {
        "query":                TEST_QUERY,
        "allowed_collections":  TEST_COLLECTIONS,
        "user_id":              TEST_USER,
        "history":              [],
    }
    try:
        t0   = time.time()
        resp = requests.post(f"{API_BASE}/api/chat", json=payload, timeout=60)
        elapsed = round(time.time() - t0, 2)

        check("/api/chat returns 200", resp.status_code == 200,
              f"HTTP {resp.status_code} in {elapsed}s")

        if resp.status_code == 200:
            data = resp.json()
            ai_answer = data.get("answer", "")
            sources   = data.get("sources", [])
            has_ctx   = data.get("has_context", False)

            check("Response has 'answer' field",     bool(ai_answer),     f"{len(ai_answer)} chars")
            check("Response has 'sources' field",    "sources" in data,   f"{len(sources)} source(s)")
            check("Response has 'has_context' field","has_context" in data, f"has_context={has_ctx}")

            print(f"\n  {INFO}  Query   : {TEST_QUERY}")
            print(f"  {INFO}  Answer  : {ai_answer[:200]}{'...' if len(ai_answer) > 200 else ''}")
            print(f"  {INFO}  Sources : {sources}")

    except requests.exceptions.Timeout:
        check("/api/chat returns 200", False, "Timeout after 60s — Gemini might be slow")
    except Exception as e:
        check("/api/chat returns 200", False, str(e))
else:
    print(f"  {INFO}  Skipped (Flask not running).")


# ══════════════════════════════════════════════════════════════════════════════
# 5. Memory persistence — exchange from step 4 must be in Redis now
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 5 — Memory persistence after /api/chat")
print("═"*60)

if FLASK_OK and REDIS_OK and ai_answer:
    from memory import get_memory
    history = get_memory(TEST_USER)
    saved_q = any(m["role"] == "user"  and TEST_QUERY   in m["content"] for m in history)
    saved_a = any(m["role"] == "model" and ai_answer[:30] in m["content"] for m in history)

    check("User query persisted in Redis",    saved_q, f"{len(history)} messages in store")
    check("AI answer persisted in Redis",     saved_a, f"AI stored: {bool(saved_a)}")
    print(f"  {INFO}  Redis memory dump for {TEST_USER}:")
    for i, m in enumerate(history, 1):
        print(f"       {i}. [{m['role'].upper():5}] {m['content'][:80]}...")
else:
    print(f"  {INFO}  Skipped (Flask or Redis not available, or no answer received).")


# ══════════════════════════════════════════════════════════════════════════════
# 6. /api/clear_memory
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 6 — /api/clear_memory  endpoint")
print("═"*60)

if FLASK_OK:
    try:
        resp = requests.post(f"{API_BASE}/api/clear_memory",
                             json={"user_id": TEST_USER}, timeout=10)
        check("/api/clear_memory returns 200", resp.status_code == 200,
              resp.json().get("message", ""))
    except Exception as e:
        check("/api/clear_memory returns 200", False, str(e))
else:
    print(f"  {INFO}  Skipped.")


# ══════════════════════════════════════════════════════════════════════════════
# 7. Verify Redis is empty after clear
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  STEP 7 — Confirm memory cleared in Redis")
print("═"*60)

if FLASK_OK and REDIS_OK:
    from memory import get_memory
    history = get_memory(TEST_USER)
    check("Redis memory is empty after clear", len(history) == 0,
          f"{len(history)} messages remaining")
else:
    print(f"  {INFO}  Skipped.")


# ══════════════════════════════════════════════════════════════════════════════
# SUMMARY
# ══════════════════════════════════════════════════════════════════════════════
print("\n" + "═"*60)
print("  SUMMARY")
print("═"*60)
passed = sum(1 for _, ok in results if ok)
total  = len(results)
for label, ok in results:
    icon = "✔" if ok else "✘"
    print(f"  {icon}  {label}")
print(f"\n  Result: {passed}/{total} checks passed")
if passed == total:
    print("  \033[92m🎉 All checks passed — pipeline is healthy!\033[0m")
else:
    failed = [l for l, ok in results if not ok]
    print(f"  \033[91m⚠  Failed: {failed}\033[0m")
print("═"*60 + "\n")
