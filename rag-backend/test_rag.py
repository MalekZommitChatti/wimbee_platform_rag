import sys
import os

# Add the root directory to sys.path
sys.path.append(os.getcwd())

import config
from rag.retriever import retrieve
from rag.generator import generate_answer

def test():
    query = "Hello, who are you?"
    allowed_collections = ["public"]
    
    print(f"Testing RAG for query: '{query}'")
    try:
        # 1. Retrieve
        print("Retrieving chunks...")
        chunks = retrieve(query, allowed_collections)
        print(f"Retrieved {len(chunks)} chunks.")
        
        # 2. Generate
        print("Generating answer...")
        result = generate_answer(query, chunks)
        print("Result:", result)
    except Exception as e:
        print("Error during test:", str(e))
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test()
