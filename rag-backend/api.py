import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

from rag.retriever import retrieve
from rag.generator import generate_answer
import config

app = Flask(__name__)
# Enable CORS for all routes (important since Next.js frontend calls this directly if client-side, 
# although our architecture calls it server-side)
CORS(app)

@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json()
    if not data or not data.get("query", "").strip():
        return jsonify({"error": "No query provided"}), 400

    query = data["query"].strip()
    allowed_collections = data.get("allowed_collections", ["public"])
    history = data.get("history", []) # List of {"role": "...", "content": "..."}
    
    print(f"--- [API CHAT] Query: '{query}' ---")
    print(f"--- [API CHAT] Collections: {allowed_collections} ---")
    print(f"--- [API CHAT] History Length: {len(history)} ---")

    try:
        # 1. Retrieve relevant chunks based on history and permissions
        chunks = retrieve(query, allowed_collections, history=history)

        # 2. Map collection keys to human-readable names for the AI's "self-awareness"
        collection_names = [config.ALIASES.get(k, k) for k in allowed_collections]
        
        # 3. Generate answer with history and specific authorized collection names
        result = generate_answer(query, chunks, history=history, authorized_collections=collection_names)

        return jsonify({
            "answer": result["answer"],
            "sources": result["Documents"],
            "has_context": result["has_context"]
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/sync", methods=["POST"])
def sync():
    try:
        from sync_storage import sync_bucket
        sync_bucket()
        return jsonify({"status": "success", "message": "Synchronization complete"})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
