import sys
import os

# Add current directory to path so we can import rag modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from rag.retriever import retrieve
from rag.generator import generate_answer

def test_memory_logic():
    """
    Simulates a 2-turn conversation to verify that:
    1. The retriever contextualizes queries.
    2. The generator uses ChatSession history.
    """
    # Note: This requires valid documents in ChromaDB to actually return text,
    # but we can at least verify the flow and contextualization prints.
    
    query1 = "Qui est le PDG de WimSocialBee ?"
    allowed = ["public"]
    history = []
    
    print("\n" + "="*50)
    print("TURN 1: Initial Question")
    print("="*50)
    print(f"User: {query1}")
    
    chunks1 = retrieve(query1, allowed, history=history)
    result1 = generate_answer(query1, chunks1, history=history)
    
    print("-" * 30)
    print(f"Retrieved {len(chunks1)} chunks.")
    print(f"Assistant: {result1['answer']}")
    
    # Update history
    history.append({"role": "user", "content": query1})
    history.append({"role": "assistant", "content": result1['answer']})
    
    print("\n" + "="*50)
    print("TURN 2: Follow-up Question")
    print("="*50)
    query2 = "Quel est son âge ?"
    print(f"User: {query2}")
    print(f"(Expected: Retriever should rephrase 'son âge' to '[PDG Name] âge')")
    print("-" * 30)

    chunks2 = retrieve(query2, allowed, history=history)
    result2 = generate_answer(query2, chunks2, history=history)
    
    print("-" * 30)
    print(f"Retrieved {len(chunks2)} chunks.")
    print(f"Assistant: {result2['answer']}")

if __name__ == "__main__":
    print("Starting Memory Logic Test...")
    try:
        test_memory_logic()
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"\nTest failed with error: {e}")
