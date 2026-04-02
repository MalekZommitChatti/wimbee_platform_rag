import sys
import os

# Add the root directory to sys.path
sys.path.append(os.getcwd())

import config
from rag.retriever import retrieve

def test_rbac():
    # Simulate an HR user request (Strict Isolation)
    query = "Summarize HR policies"
    allowed_collections = ["rh"] # Now only 'rh' (HR Data) for HR role
    
    print(f"Testing RBAC for query: '{query}' with permissions: {allowed_collections}")
    
    # Run retrieval
    results = retrieve(query, allowed_collections)
    
    for res in results:
        print(f"- Found in: {res['folder']} (Source: {res['source']})")
    
    # Check if we got any HR data
    hr_found = any(res['folder'] == 'hr_data' for res in results)
    if hr_found:
        print("SUCCESS: HR documents were retrieved correctly using the 'rh' key.")
    else:
        print("FAILURE: No HR documents found. Check if 'hr_data' collection exists and has documents.")

if __name__ == "__main__":
    test_rbac()
