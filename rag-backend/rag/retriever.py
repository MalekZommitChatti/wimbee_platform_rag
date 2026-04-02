"""
retriever.py — Retrieves relevant document chunks from ChromaDB
               based on the user's role permissions.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config

from openai import OpenAI
import chromadb


def get_chroma_client() -> chromadb.PersistentClient:
    return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


def embed_query(query: str) -> list[float]:
    """Embed a user query for similarity search using OpenAI."""
    client = OpenAI(api_key=config.OPENAI_API_KEY, base_url=config.OPENAI_BASE_URL)
    response = client.embeddings.create(
        model=config.EMBEDDING_MODEL,
        input=query,
    )
    return response.data[0].embedding


def contextualize_query(query: str, history: list[dict] = None) -> str:
    """
    If there's history, use OpenAI to re-phrase the query to a standalone question.
    """
    if not history or len(history) == 0:
        return query

    client = OpenAI(api_key=config.OPENAI_API_KEY, base_url=config.OPENAI_BASE_URL)

    # Format last few messages for context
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

    try:
        response = client.chat.completions.create(
            model=config.GENERATION_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0,
            max_tokens=200,
        )
        standalone_query = response.choices[0].message.content.strip().strip('"').strip("'")
        print(f"  [RETRIEVER] Contextualized query: '{query}' -> '{standalone_query}'")
        return standalone_query
    except Exception as e:
        print(f"  [RETRIEVER] Error contextualizing query: {e}. Using original.")
        return query


def retrieve(query: str, allowed_collections: list[str], history: list[dict] = None, top_k: int = config.TOP_K) -> list[dict]:
    """
    Query all specified collections and return the
    top_k most relevant chunks, merged and sorted by distance.
    Uses conversation history to contextualize the query if needed.
    """
    # 1. Contextualize the query if history is provided
    search_query = contextualize_query(query, history)
    
    permitted_collections = allowed_collections if allowed_collections else ["public"]
    query_embedding = embed_query(search_query)

    client = get_chroma_client()
    results = []

    for folder_key in permitted_collections:
        # 1. Resolve alias (e.g. 'rh' -> 'HR Data') if it exists
        real_key = config.ALIASES.get(folder_key, folder_key)
        
        # 2. Map real key (e.g. 'HR Data') to ChromaDB collection name (e.g. 'hr_data')
        collection_name = config.FOLDER_COLLECTIONS.get(real_key)
        
        if not collection_name:
            print(f"  [RETRIEVER] Warning: No mapping found for key '{folder_key}' (as '{real_key}'). Skipping.")
            continue
            
        try:
            print(f"  [RETRIEVER] Querying collection: '{collection_name}' (for input key: '{folder_key}')...")
            collection = client.get_collection(name=collection_name)
        except Exception:
            # Collection doesn't exist yet (no documents indexed)
            print(f"  [RETRIEVER] Collection '{collection_name}' does not exist (not indexed).")
            continue

        count = collection.count()
        if count == 0:
            print(f"  [RETRIEVER] Collection '{collection_name}' is empty.")
            continue

        query_k = min(top_k, count)
        response = collection.query(
            query_embeddings=[query_embedding],
            n_results=query_k,
            include=["documents", "metadatas", "distances"],
        )

        for doc, meta, dist in zip(
            response["documents"][0],
            response["metadatas"][0],
            response["distances"][0],
        ):
            results.append(
                {
                    "text": doc,
                    "source": meta.get("source", "unknown"),
                    "folder": meta.get("folder", collection_name),
                    "score": dist,
                }
            )

    # Sort by cosine distance (ascending — most relevant first)
    results.sort(key=lambda x: x["score"])
    return results[:top_k]
