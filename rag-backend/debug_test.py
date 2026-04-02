"""Quick diagnostic script to pinpoint the error."""
import traceback
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print("=== 1. Testing config import ===")
try:
    import config
    print(f"  OPENAI_API_KEY present: {bool(config.OPENAI_API_KEY)}")
    print(f"  EMBEDDING_MODEL: {config.EMBEDDING_MODEL}")
    print(f"  GENERATION_MODEL: {config.GENERATION_MODEL}")
    print("  OK")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== 2. Testing OpenAI client ===")
try:
    from openai import OpenAI
    client = OpenAI(api_key=config.OPENAI_API_KEY, base_url=config.OPENAI_BASE_URL)
    print("  Client created OK")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== 3. Testing embedding ===")
try:
    response = client.embeddings.create(
        model=config.EMBEDDING_MODEL,
        input="test query",
    )
    vec = response.data[0].embedding
    print(f"  Embedding OK — dimensions: {len(vec)}")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== 4. Testing ChromaDB retriever ===")
try:
    from rag.retriever import retrieve
    results = retrieve("hello", ["Public Docs"], history=[])
    print(f"  Retriever OK — {len(results)} chunks returned")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== 5. Testing generator ===")
try:
    from rag.generator import generate_answer
    # Use empty chunks to test the no-context path
    result = generate_answer("hello", [], history=[])
    print(f"  Generator OK (no-context path) — answer: {result['answer'][:80]}")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== 6. Testing generator WITH context ===")
try:
    dummy_chunks = [{"source": "test.pdf", "folder": "Public Docs", "text": "WimBee is a great company."}]
    result = generate_answer("hello", dummy_chunks, history=[])
    print(f"  Generator WITH context OK — answer: {result['answer'][:80].encode('ascii', 'ignore').decode('ascii')}")
except Exception as e:
    print(f"  FAIL: {e}")
    traceback.print_exc()

print("\n=== DONE ===")
