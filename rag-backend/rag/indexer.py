"""
indexer.py — Indexes PDFs from documents/<folder> into ChromaDB collections.

Usage:
    python -m rag.indexer              # index all folders
    python -m rag.indexer --folder rh  # index only the rh folder
"""

import os
import sys
import argparse


import fitz  # PyMuPDF
from openai import OpenAI
import chromadb

# Allow running as a script from the project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config


def get_chroma_client() -> chromadb.PersistentClient:
    os.makedirs(config.CHROMA_DB_PATH, exist_ok=True)
    return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


def extract_text_from_pdf(pdf_path: str) -> str:
    """Extract plain text from all pages of a PDF."""
    text = ""
    try:
        doc = fitz.open(pdf_path)
        for page in doc:
            text += page.get_text()
        doc.close()
    except Exception as e:
        print(f"  [WARN] Could not read {pdf_path}: {e}")
    return text


def chunk_text(text: str, chunk_size: int = config.CHUNK_SIZE,
               overlap: int = config.CHUNK_OVERLAP) -> list[str]:
    """Split text into overlapping character-level chunks."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end].strip())
        start += chunk_size - overlap
    return [c for c in chunks if len(c) > 50]  # drop near-empty chunks


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for a list of texts using the OpenAI embedding model."""
    client = OpenAI(api_key=config.OPENAI_API_KEY, base_url=config.OPENAI_BASE_URL)
    # OpenAI supports batching — send all chunks in a single call
    response = client.embeddings.create(
        model=config.EMBEDDING_MODEL,
        input=texts,
    )
    # Sort by index to preserve order
    return [item.embedding for item in sorted(response.data, key=lambda x: x.index)]



def index_folder(folder_name: str, clear_first: bool = False):
    """Index all PDFs in a single documents/<folder_name> into ChromaDB."""
    folder_path = os.path.join(config.DOCUMENTS_PATH, folder_name)
    if not os.path.isdir(folder_path):
        print(f"[SKIP] Folder not found: {folder_path}")
        return

    pdf_files = [f for f in os.listdir(folder_path) if f.lower().endswith(".pdf")]
    if not pdf_files:
        print(f"[SKIP] No PDFs in {folder_path}")
        return

    print(f"\n[INDEX] Folder: {folder_name} ({len(pdf_files)} PDFs)")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS[folder_name]

    if clear_first:
        try:
            client.delete_collection(name=collection_name)
            print(f"[RE-INDEX] Cleared existing collection for '{folder_name}'")
        except ValueError:
            pass

    collection = client.get_or_create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"},
    )

    for pdf_file in pdf_files:
        pdf_path = os.path.join(folder_path, pdf_file)
        print(f"  Processing: {pdf_file}")

        text = extract_text_from_pdf(pdf_path)
        if not text.strip():
            print(f"  [WARN] No text extracted from {pdf_file}")
            continue

        chunks = chunk_text(text)
        print(f"    -> {len(chunks)} chunks")

        embeddings = embed_texts(chunks)

        ids = [f"{folder_name}::{pdf_file}::chunk_{i}" for i in range(len(chunks))]
        metadatas = [
            {"source": pdf_file, "folder": folder_name, "chunk_index": i}
            for i in range(len(chunks))
        ]

        # Upsert in batches of 100
        batch_size = 100
        for b in range(0, len(ids), batch_size):
            collection.upsert(
                ids=ids[b: b + batch_size],
                embeddings=embeddings[b: b + batch_size],
                documents=chunks[b: b + batch_size],
                metadatas=metadatas[b: b + batch_size],
            )

        print(f"    [OK] Indexed {pdf_file}")


def delete_document(folder_name: str, filename: str):
    """Delete a document from disk and remove its chunks from ChromaDB."""
    file_path = os.path.join(config.DOCUMENTS_PATH, folder_name, filename)
    if os.path.exists(file_path):
        os.remove(file_path)
        print(f"[DELETE] Removed file from disk: {file_path}")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS.get(folder_name)
    if collection_name:
        try:
            collection = client.get_collection(name=collection_name)
            collection.delete(where={"source": filename})
            print(f"  [OK] Removed chunks for '{filename}' from ChromaDB.")
        except ValueError:
            pass  # Collection does not exist


def index_all():
    for folder_name in config.FOLDER_COLLECTIONS:
        index_folder(folder_name)
    print("\n[DONE] Indexing complete.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Index documents into ChromaDB")
    parser.add_argument("--folder", choices=list(config.FOLDER_COLLECTIONS.keys()),
                        help="Index a specific folder only")
    args = parser.parse_args()

    if args.folder:
        index_folder(args.folder)
    else:
        index_all()
