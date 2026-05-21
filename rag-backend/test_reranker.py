import os
import sys
import logging

# Add the current directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config
from rag.retriever import retrieve

logging.basicConfig(level=logging.INFO)

def test_reranker():
    print("--- Testing Reranker Integration ---")
    query = "What is the policy for remote work?"
    # Assuming 'public' or similar exists in your ChromaDB
    # If not, this will still test the model loading logic
    allowed_collections = ["public"] 
    
    print(f"Query: {query}")
    print("Retrieving and reranking...")
    
    try:
        results = retrieve(query, allowed_collections)
        print(f"\nSUCCESS: Retrieved {len(results)} chunks.")
        for i, res in enumerate(results):
            print(f"{i+1}. [Score: {res.get('score_rerank', 'N/A'):.4f}] {res['source']} (p.{res.get('page', '?')})")
            print(f"   Text snippet: {res['text'][:100]}...")
    except Exception as e:
        print(f"\nERROR: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_reranker()
