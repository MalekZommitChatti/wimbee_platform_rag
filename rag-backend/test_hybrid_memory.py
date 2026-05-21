"""
test_hybrid_memory.py — Unit test to verify the Hybrid Summary-Buffer pattern in memory.py.
"""

import os
import sys
import logging

# Set up logging to stdout
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Add current directory to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import config
from memory import get_memory, save_memory, clear_memory, get_redis

def run_test():
    user_id = "test_user_production"
    session_id = "test_session_hybrid_123"

    print("\n" + "="*60)
    print("STARTING HYBRID SUMMARY-BUFFER TEST")
    print("="*60)

    # 1. Clean up any existing keys for this test
    print("\nStep 1: Clearing existing Redis memory for test slot...")
    clear_memory(user_id, session_id)

    # 2. Check initial state
    print("\nStep 2: Checking initial empty state...")
    mem = get_memory(user_id, session_id)
    print(f"Buffer messages: {len(mem['buffer'])}")
    print(f"Summary text: '{mem['summary']}'")
    assert len(mem['buffer']) == 0
    assert mem['summary'] == ""
    print("✓ Initial state verified empty.")

    # 3. Save 2 exchanges (4 messages total) - fits within MEMORY_BUFFER_SIZE = 6
    print("\nStep 3: Saving first 2 exchanges (under the buffer threshold)...")
    save_memory(user_id, "Bonjour, je m'appelle Alice.", "Enchanté Alice ! Comment puis-je t'aider aujourd'hui ?", session_id)
    save_memory(user_id, "Je travaille dans l'équipe marketing.", "Super ! Le marketing est un domaine passionnant chez Wimbee.", session_id)

    # Inspect
    mem = get_memory(user_id, session_id)
    print(f"Buffer messages: {len(mem['buffer'])}")
    print(f"Summary text: '{mem['summary']}'")
    for idx, msg in enumerate(mem['buffer']):
        print(f"  [{idx}] {msg['role']}: {msg['content']}")
    
    assert len(mem['buffer']) == 4
    assert mem['summary'] == ""
    print("✓ Under-threshold buffer verified (verbatim cache active, no summary yet).")

    # 4. Save a 3rd exchange (bringing total verbatim messages to 6) - exact limit
    print("\nStep 4: Saving 3rd exchange (buffer exactly at 6)...")
    save_memory(user_id, "J'aime utiliser Python pour mes projets.", "Python est un excellent choix, très puissant pour l'automatisation.", session_id)
    
    mem = get_memory(user_id, session_id)
    print(f"Buffer messages: {len(mem['buffer'])}")
    print(f"Summary text: '{mem['summary']}'")
    assert len(mem['buffer']) == 6
    assert mem['summary'] == ""
    print("✓ Exact threshold verified (6 messages kept verbatim, no summary yet).")

    # 5. Save a 4th exchange (overflow! Should evict oldest 2 messages and trigger summarization)
    print("\nStep 5: Saving 4th exchange (OVERFLOW TRIGGER!)...")
    print("This will trigger a Gemini call to summarize the 2 oldest messages:")
    print(" - User: 'Bonjour, je m'appelle Alice.'")
    print(" - Assistant: 'Enchanté Alice ! Comment puis-je t'aider aujourd'hui ?'")
    
    save_memory(user_id, "Je voudrais savoir comment poser des congés.", "Pour poser des congés, tu dois te connecter au portail RH et faire une demande.", session_id)

    # Inspect after overflow
    mem = get_memory(user_id, session_id)
    print("\n=== AFTER OVERFLOW INSPECTION ===")
    print(f"Buffer messages count: {len(mem['buffer'])} (Should be exactly 6)")
    print(f"Summary text: '{mem['summary']}' (Should contain 'Alice')")
    print("Verbatim buffer content (chronological):")
    for idx, msg in enumerate(mem['buffer']):
        print(f"  [{idx}] {msg['role']}: {msg['content']}")

    assert len(mem['buffer']) == 6
    assert len(mem['summary']) > 0
    assert "alice" in mem['summary'].lower()
    print("\n✓ OVERFLOW AND AUTO-SUMMARIZATION SUCCESSFUL!")
    print("The oldest messages were compressed into the rolling memory, keeping the buffer size constant!")

    # 6. Clean up
    print("\nStep 6: Cleaning up test keys...")
    clear_memory(user_id, session_id)
    print("✓ Cleanup done. Test suite complete!")
    print("="*60 + "\n")

if __name__ == "__main__":
    run_test()
