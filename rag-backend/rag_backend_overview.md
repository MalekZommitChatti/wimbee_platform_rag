# 🏗️ WimBee RAG Backend: Overview & Architecture

The `rag-backend` is a Python microservice designed to handle Document Retrieval-Augmented Generation (RAG). It serves as the "brain" for the WimBee chatbot, managing how documents are ingested, stored, and queried.

---

## 📂 Directory Structure Breakdown

### 1. The Core Engine (`rag/` folder)
This package contains the actual AI and search logic.
| File | Role | How it works |
| :--- | :--- | :--- |
| **`indexer.py`** | **Data Ingestion** | Extracts text from PDFs → Chunks text → Creates Vector Embeddings → Saves to ChromaDB. |
| **`retriever.py`** | **Semantic Search** | Takes user query → Contextualizes it using history → Finds relevant chunks in authorized ChromaDB collections. |
| **`generator.py`** | **Answer Creation** | Combines chunks + history + query → Calls LLM (DeepSeek) → Returns cited answer. |
| `__init__.py` | Package Marker | Allows other files to import logic from the `rag` folder. |

### 2. Main Entry Points
| File | Purpose | Description |
| :--- | :--- | :--- |
| **`api.py`** | **Web Server** | A Flask server providing `/api/chat` (for AI queries) and `/api/sync` (to update docs). |
| **`sync_storage.py`** | **Data Sync** | Downloads PDFs from Supabase Storage buckets to the local `documents/` folder and triggers the indexer. |

### 3. Configuration & Infrastructure
| File | Purpose | Description |
| :--- | :--- | :--- |
| **`config.py`** | **Central Settings** | Defines model names, paths, and the RBAC (Role-Based Access Control) mapping for document security. |
| **`.env`** | **Secrets** | Stores API Keys (OpenRouter, Supabase) and environment-specific variables. |
| `requirements.txt` | Dependencies | List of all Python packages required to run the service. |
| `start-rag.bat` | Launcher | Helper script to start the Flask server on Windows. |

### 4. Data Storage (Generated)
| Directory | Content |
| :--- | :--- |
| **`chroma_db/`** | The persistent vector database (the AI's long-term memory). |
| **`documents/`** | Local copies of the PDF files organized by category (Public, HR, Finance, etc.). |

### 5. Development & Utility Tools
These are used for testing and maintenance, but aren't part of the "live" request flow:
- **`inspect_db.py`**: Used to verify what's inside the vector database.
- **`test_rag.py` / `test_rbac.py`**: Automated tests for checking RAG quality and document security.
- **`update_supabase_rbac.py`**: Tool to manage permissions on the Supabase side.
- **`debug_*.py`**: Temporary scripts used during development.

---

## 🔄 How It Works (The Workflow)

1.  **Synchronization**: When the `/api/sync` endpoint is called, `sync_storage.py` checks Supabase for new documents, downloads them, and tells `indexer.py` to process them.
2.  **Indexing**: `indexer.py` turns PDF pages into mathematical vectors (embeddings) and stores them in `chroma_db/`.
3.  **Chatting**: When a user asks a question via `/api/chat`:
    - `retriever.py` looks up the user's role in `config.py` to see which collections they can access.
    - It finds the 5 most relevant document chunks.
    - `generator.py` sends these chunks to the LLM to write a friendly answer as "Wimbee".

---

## 🚀 Key Files to Watch
If you are developing or debugging, these are the **most important** files:
1.  **`config.py`**: Changes here affect which roles can see which documents.
2.  **`api.py`**: The interface between your Next.js frontend and the AI.
3.  **`rag/generator.py`**: Adjust the "persona" or response style of the chatbot here.
4.  **`.env`**: Ensure your API keys are always valid.
