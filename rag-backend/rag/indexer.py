# """
# indexer.py — Indexes PDFs from documents/<folder> into ChromaDB collections.

# Usage:
#     python -m rag.indexer              # index all folders
#     python -m rag.indexer --folder rh  # index only the rh folder
# """

# import os
# import sys
# import argparse


# import fitz  # PyMuPDF
# import chromadb
# from chromadb.utils import embedding_functions

# # Allow running as a script from the project root
# sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# import config


# def get_chroma_client() -> chromadb.PersistentClient:
#     os.makedirs(config.CHROMA_DB_PATH, exist_ok=True)
#     return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


# def get_gemini_ef():
#     """Returns the native Gemini embedding function for ChromaDB."""
#     return embedding_functions.GoogleGenerativeAiEmbeddingFunction(
#         api_key=config.GEMINI_API_KEY,
#         model_name=config.EMBEDDING_MODEL
#     )


# def extract_text_from_pdf(pdf_path: str) -> str:
#     """Extract plain text from all pages of a PDF."""
#     text = ""
#     try:
#         doc = fitz.open(pdf_path)
#         for page in doc:
#             text += page.get_text()
#         doc.close()
#     except Exception as e:
#         print(f"  [WARN] Could not read {pdf_path}: {e}")
#     return text


# def chunk_text(text: str, chunk_size: int = config.CHUNK_SIZE,
#                overlap: int = config.CHUNK_OVERLAP) -> list[str]:
#     """Split text into overlapping character-level chunks."""
#     chunks = []
#     start = 0
#     while start < len(text):
#         end = start + chunk_size
#         chunks.append(text[start:end].strip())
#         start += chunk_size - overlap
#     return [c for c in chunks if len(c) > 50]  # drop near-empty chunks


# def index_folder(folder_name: str, clear_first: bool = False):
#     """Index all PDFs in a single documents/<folder_name> into ChromaDB."""
#     folder_path = os.path.join(config.DOCUMENTS_PATH, folder_name)
#     if not os.path.isdir(folder_path):
#         print(f"[SKIP] Folder not found: {folder_path}")
#         return

#     pdf_files = [f for f in os.listdir(folder_path) if f.lower().endswith(".pdf")]
#     if not pdf_files:
#         print(f"[SKIP] No PDFs in {folder_path}")
#         return

#     print(f"\n[INDEX] Folder: {folder_name} ({len(pdf_files)} PDFs)")

#     client = get_chroma_client()
#     collection_name = config.FOLDER_COLLECTIONS[folder_name]
#     gemini_ef = get_gemini_ef()

#     if clear_first:
#         try:
#             client.delete_collection(name=collection_name)
#             print(f"[RE-INDEX] Cleared existing collection for '{folder_name}'")
#         except ValueError:
#             pass

#     collection = client.get_or_create_collection(
#         name=collection_name,
#         embedding_function=gemini_ef,
#         metadata={"hnsw:space": "cosine"},
#     )

#     for pdf_file in pdf_files:
#         pdf_path = os.path.join(folder_path, pdf_file)
#         print(f"  Processing: {pdf_file}")

#         text = extract_text_from_pdf(pdf_path)
#         if not text.strip():
#             print(f"  [WARN] No text extracted from {pdf_file}")
#             continue

#         chunks = chunk_text(text)
#         print(f"    -> {len(chunks)} chunks")

#         ids = [f"{folder_name}::{pdf_file}::chunk_{i}" for i in range(len(chunks))]
#         metadatas = [
#             {"source": pdf_file, "folder": folder_name, "chunk_index": i}
#             for i in range(len(chunks))
#         ]

#         # Add in batches of 100 — ChromaDB handles the embedding internally now!
#         batch_size = 100
#         for b in range(0, len(ids), batch_size):
#             collection.add(
#                 ids=ids[b: b + batch_size],
#                 documents=chunks[b: b + batch_size],
#                 metadatas=metadatas[b: b + batch_size],
#             )

#         print(f"    [OK] Indexed {pdf_file}")

#         print(f"    [OK] Indexed {pdf_file}")


# def delete_document(folder_name: str, filename: str):
#     """Delete a document from disk and remove its chunks from ChromaDB."""
#     file_path = os.path.join(config.DOCUMENTS_PATH, folder_name, filename)
#     if os.path.exists(file_path):
#         os.remove(file_path)
#         print(f"[DELETE] Removed file from disk: {file_path}")

#     client = get_chroma_client()
#     collection_name = config.FOLDER_COLLECTIONS.get(folder_name)
#     if collection_name:
#         try:
#             collection = client.get_collection(name=collection_name)
#             collection.delete(where={"source": filename})
#             print(f"  [OK] Removed chunks for '{filename}' from ChromaDB.")
#         except ValueError:
#             pass  # Collection does not exist


# def index_all():
#     for folder_name in config.FOLDER_COLLECTIONS:
#         index_folder(folder_name)
#     print("\n[DONE] Indexing complete.")


# if __name__ == "__main__":
#     parser = argparse.ArgumentParser(description="Index documents into ChromaDB")
#     parser.add_argument("--folder", choices=list(config.FOLDER_COLLECTIONS.keys()),
#                         help="Index a specific folder only")
#     args = parser.parse_args()

#     if args.folder:
#         index_folder(args.folder)
#     else:
#         index_all()


"""
indexer.py — Indexes PDFs from documents/<folder> into ChromaDB collections.

Usage:
    python -m rag.indexer              # index all folders
    python -m rag.indexer --folder rh  # index only the rh folder

Changes from original:
    1. Replaced print() with structured logging (logging module)
    2. Added singleton pattern for Gemini embedding function
    3. Replaced extract_text_from_pdf() with extract_text_by_page() — preserves page numbers
    4. Replaced character-level chunking with RecursiveCharacterTextSplitter (token-aware)
    5. Added file_hash() for change detection — skips unchanged files on re-index
    6. Added upsert_with_retry() — replaces collection.add() with upsert + exponential backoff
    7. index_folder() now attaches page number + file hash to every chunk metadata
    8. Fixed duplicate print statement bug (line 80 in original)
"""

import os
import sys
import argparse
import hashlib
import time
import logging
from unittest.mock import MagicMock

# -- CHANGE 1: Structured logging instead of print() --------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

# Allow fitz (PyMuPDF) DLL load errors to be handled gracefully
try:
    import fitz  # PyMuPDF
except ImportError:
    logger.warning("PyMuPDF (fitz) failed to load. Indexing PDFs will not work. Please install VC++ Redistributable.")
    sys.modules["fitz"] = MagicMock()
    import fitz

import chromadb
from chromadb.utils import embedding_functions
from langchain_text_splitters import RecursiveCharacterTextSplitter

# Allow running as a script from the project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config
from rapidocr_onnxruntime import RapidOCR

ocr_engine = None

def get_ocr_engine():
    global ocr_engine
    if ocr_engine is None:
        ocr_engine = RapidOCR()
    return ocr_engine


# ── CHANGE 2: Singleton for Gemini embedding function ────────────────────────
# Original recreated the EF object on every call, wasting connection setup.
# Module-level singleton ensures it's created once and reused.
_gemini_ef = None

def get_gemini_ef():
    global _gemini_ef
    if _gemini_ef is None:
        _gemini_ef = embedding_functions.GoogleGenerativeAiEmbeddingFunction(
            api_key=config.GEMINI_API_KEY,
            model_name=config.EMBEDDING_MODEL
        )
    return _gemini_ef


def get_chroma_client() -> chromadb.PersistentClient:
    os.makedirs(config.CHROMA_DB_PATH, exist_ok=True)
    return chromadb.PersistentClient(path=config.CHROMA_DB_PATH)


def extract_text_with_ocr(pixmap) -> str:
    """Use RapidOCR to extract text from a page or image pixmap."""
    try:
        img_bytes = pixmap.tobytes("png")
        engine = get_ocr_engine()
        result, _ = engine(img_bytes)
        if result:
            return "\n".join([line[1] for line in result])
        return ""
    except Exception as e:
        logger.warning(f"  [OCR ERROR] RapidOCR failed: {e}")
        return ""


def _ocr_image_bytes(img_bytes: bytes) -> str:
    """Run RapidOCR on raw PNG bytes (used for embedded chart/graph images)."""
    try:
        engine = get_ocr_engine()
        result, _ = engine(img_bytes)
        if result:
            return "\n".join([line[1] for line in result])
        return ""
    except Exception as e:
        logger.debug(f"  [OCR IMAGE] RapidOCR failed: {e}")
        return ""


def _extract_chart_text_from_page(pdf_path: str, page_num: int) -> str:
    """
    Extract text embedded inside charts, graphs, and figures on a page.

    Strategy: iterate over every image object on the page, run RapidOCR on
    each one that is large enough to be a chart (not a logo or decorative icon).
    This captures axis labels, data labels, titles, and legends that are drawn
    as image elements rather than PDF text objects.
    """
    min_px = getattr(config, "VISION_MIN_IMAGE_PX", 150)
    parts: list[str] = []
    try:
        doc = fitz.open(pdf_path)
        fitz_page = doc[page_num - 1]
        images = fitz_page.get_images(full=True)
        for img_info in images:
            xref = img_info[0]
            try:
                pix = fitz.Pixmap(doc, xref)
                if pix.width < min_px or pix.height < min_px:
                    continue
                # Skip portrait-shaped images (photos of people) — OCR on faces
                # produces garbage. Charts/graphs/tables are wider than tall or
                # roughly square. Portrait ratio: height > 1.3 × width.
                if pix.height > pix.width * 1.3:
                    continue
                # Convert CMYK / non-RGB pixmaps to RGB before PNG encode
                if pix.n > 4:
                    pix = fitz.Pixmap(fitz.csRGB, pix)
                img_bytes = pix.tobytes("png")
                text = _ocr_image_bytes(img_bytes)
                if text and text.strip():
                    parts.append(text.strip())
            except Exception as e:
                logger.debug(f"    [CHART OCR] xref={xref} page={page_num}: {e}")
        doc.close()
    except Exception as e:
        logger.warning(f"  [CHART OCR] Failed to process page {page_num}: {e}")
    return "\n".join(parts)


def _detect_column_boundaries(x_centers: list[float], page_width: float) -> list[float]:
    """
    Statistically detect column boundaries from a list of X-center positions.

    Instead of a fixed gap threshold, this computes the mean and standard
    deviation of all gaps between consecutive unique X positions. Boundaries
    are placed where the gap is an outlier — significantly above the mean
    (mean + 1 standard deviation). This adapts automatically to any page
    width, column count, or font size.

    A noise floor of 2% of page width prevents micro-variations in text
    alignment from being classified as column boundaries.
    """
    unique_x = sorted(set(round(x, 1) for x in x_centers))
    if len(unique_x) < 2:
        return []

    gaps = [
        (unique_x[i + 1] - unique_x[i], (unique_x[i] + unique_x[i + 1]) / 2)
        for i in range(len(unique_x) - 1)
    ]
    sizes = [g[0] for g in gaps]
    mean   = sum(sizes) / len(sizes)
    var    = sum((s - mean) ** 2 for s in sizes) / len(sizes)
    std    = var ** 0.5

    # A gap qualifies as a column separator when it is an outlier AND
    # exceeds the noise floor (2% of page width).
    noise_floor = page_width * 0.02
    threshold   = max(mean + std, noise_floor)

    raw = [mid for size, mid in gaps if size > threshold]

    # Merge boundaries within 5% of page width of each other
    merged: list[float] = []
    for b in raw:
        if not merged or b - merged[-1] > page_width * 0.05:
            merged.append(b)

    return merged


def _extract_columnar_layout(page) -> str:
    """
    Extract text from multi-column content (org charts, team pages, side-by-side
    diagrams) by grouping text blocks into detected columns and reading each
    column top-to-bottom independently.

    Standard extractors (pymupdf4llm, sort=True) read left-to-right across ALL
    columns simultaneously, interleaving them:
        Opération* → CPO → CFO → Wim(n)Futurs → Talent → Facilities ...
    This destroys parent→child relationships in org charts and person→role
    pairings in team pages.

    This function uses _detect_column_boundaries() — purely data-driven, no
    hardcoded thresholds — to find where columns are, then outputs each column
    vertically:
        Opération* / Wim(n)Futurs / C/T Junior / ...
        CPO / Talent / Paie et admin RH / ...
        CFO / Facilities / Administration / ...

    Returns empty string when no multi-column layout is detected.
    """
    raw = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)
    text_blocks = []

    for block in raw.get("blocks", []):
        if block.get("type") != 0:  # skip image blocks
            continue
        lines_text = []
        for line in block.get("lines", []):
            spans_text = " ".join(
                s["text"] for s in line.get("spans", []) if s["text"].strip()
            )
            if spans_text.strip():
                lines_text.append(spans_text)
        block_text = "\n".join(lines_text).strip()
        if not block_text:
            continue
        x0, y0, x1, y1 = block["bbox"]
        text_blocks.append({
            "text":     block_text,
            "x_center": (x0 + x1) / 2,
            "y0":       y0,
        })

    if len(text_blocks) < 3:
        return ""

    boundaries = _detect_column_boundaries(
        [b["x_center"] for b in text_blocks], page.rect.width
    )

    if not boundaries:
        return ""  # single-column — default extraction already handles this

    def assign_col(x: float) -> int:
        for i, boundary in enumerate(boundaries):
            if x <= boundary:
                return i
        return len(boundaries)

    for block in text_blocks:
        block["col"] = assign_col(block["x_center"])

    num_cols = len(boundaries) + 1
    columns: dict[int, list[str]] = {i: [] for i in range(num_cols)}
    for block in sorted(text_blocks, key=lambda b: b["y0"]):
        columns[block["col"]].append(block["text"])

    parts = ["\n".join(columns[i]) for i in range(num_cols) if columns[i]]
    return "\n\n".join(parts)


def _table_to_markdown(table: list[list]) -> str:
    """Convert a pdfplumber table (list of rows) to a GFM markdown table string."""
    if not table or not table[0]:
        return ""
    cleaned = [[str(c).strip() if c is not None else "" for c in row] for row in table]
    header = cleaned[0]
    data   = cleaned[1:]
    lines  = [
        "| " + " | ".join(header) + " |",
        "| " + " | ".join("---" for _ in header) + " |",
    ]
    for row in data:
        padded = row + [""] * (len(header) - len(row))
        lines.append("| " + " | ".join(padded) + " |")
    return "\n".join(lines)


def _extract_text_by_page_pdfplumber(pdf_path: str) -> list[dict]:
    """
    Fallback extractor using pdfplumber when pymupdf4llm is unavailable.
    Tries both 'lines' and 'text' table strategies to catch bordered and
    borderless tables, then uses layout-aware full-page text extraction.
    """
    try:
        import pdfplumber
    except ImportError:
        logger.error("[INDEXER] pdfplumber not installed.")
        return []

    pages: list[dict] = []
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for i, plumber_page in enumerate(pdf.pages, start=1):
                parts: list[str] = []

                # Try bordered tables first, then borderless (stream strategy)
                for v_strat, h_strat in [
                    ("lines_strict", "lines_strict"),
                    ("lines", "lines"),
                    ("text", "text"),
                ]:
                    try:
                        tables = plumber_page.extract_tables(
                            table_settings={
                                "vertical_strategy":   v_strat,
                                "horizontal_strategy": h_strat,
                            }
                        )
                        if tables:
                            for tbl in tables:
                                md = _table_to_markdown(tbl)
                                if md:
                                    parts.append(md)
                            break  # stop once we find tables with any strategy
                    except Exception:
                        continue

                try:
                    raw = plumber_page.extract_text(layout=True, x_tolerance=3, y_tolerance=3)
                    if raw and raw.strip():
                        parts.append(raw.strip())
                except Exception as e:
                    logger.debug(f"    [TEXT] Page {i}: {e}")

                full_text = "\n\n".join(p for p in parts if p.strip())

                if not full_text.strip():
                    logger.info(f"    Page {i} has no text layer — running RapidOCR…")
                    try:
                        doc     = fitz.open(pdf_path)
                        fitz_pg = doc[i - 1]
                        pix     = fitz_pg.get_pixmap(dpi=150)
                        full_text = extract_text_with_ocr(pix)
                        doc.close()
                    except Exception as e:
                        logger.warning(f"    [OCR] Page {i} failed: {e}")

                if full_text.strip():
                    pages.append({"text": full_text, "page": i})
    except Exception as e:
        logger.warning(f"Could not read {pdf_path}: {e}")
    return pages


# ── Docling singleton ─────────────────────────────────────────────────────────
_docling_converter = None

def get_docling_converter():
    """Lazy-load the Docling converter once and reuse it across all documents."""
    global _docling_converter
    if _docling_converter is None:
        try:
            from docling.document_converter import (
                DocumentConverter, PdfFormatOption, InputFormat,
            )
            from docling.pipeline.standard_pdf_pipeline import (
                ThreadedPdfPipelineOptions,
            )

            pipeline_options = ThreadedPdfPipelineOptions(
                do_ocr=True,
                do_table_structure=True,
                generate_page_images=False,
                generate_picture_images=False,
            )
            _docling_converter = DocumentConverter(
                format_options={
                    InputFormat.PDF: PdfFormatOption(
                        pipeline_options=pipeline_options
                    )
                }
            )
            logger.info("[DOCLING] Converter ready (TableFormer + layout models loaded).")
        except Exception as e:
            logger.warning(f"[DOCLING] Init failed: {e}")
    return _docling_converter


def _extract_by_page_docling(pdf_path: str) -> list[dict]:
    """
    Extract text per page using Docling's ML pipeline.

    - IBM TableFormer model: accurately reconstructs both bordered and
      borderless tables as GFM markdown, including merged cells.
    - Layout analysis model: understands multi-column documents, org charts,
      and side-by-side content without any hardcoded spatial heuristics.
    - Built-in OCR: handles scanned pages automatically.
    - Figure/caption detection: extracts text associated with diagrams.

    Returns [] on any failure so the caller can try the next extractor.
    """
    converter = get_docling_converter()
    if converter is None:
        return []

    try:
        from docling_core.types.doc import TableItem

        result = converter.convert(pdf_path)
        doc    = result.document

        pages: dict[int, list[str]] = {}

        for item, _level in doc.iterate_items():
            if not getattr(item, "prov", None):
                continue
            page_no = item.prov[0].page_no  # 1-indexed

            if isinstance(item, TableItem):
                try:
                    text = item.export_to_markdown()
                except Exception:
                    text = getattr(item, "text", "") or ""
            else:
                text = getattr(item, "text", "") or ""

            text = text.strip()
            if text:
                pages.setdefault(page_no, []).append(text)

        if not pages:
            return []

        logger.info(
            f"  [DOCLING] Extracted {len(pages)} pages "
            f"from {os.path.basename(pdf_path)}"
        )
        return [
            {"text": "\n\n".join(texts), "page": p}
            for p, texts in sorted(pages.items())
        ]

    except Exception as e:
        logger.warning(f"  [DOCLING] Failed for {pdf_path}: {e}")
        return []


def _extract_by_page_pymupdf4llm(pdf_path: str) -> list[dict]:
    """
    Fallback extractor using pymupdf4llm + adaptive column-aware pass.
    Used when Docling is unavailable or fails.
    """
    page_text_map: dict[int, str] = {}
    try:
        import pymupdf4llm
        chunks = pymupdf4llm.to_markdown(pdf_path, page_chunks=True)
        for chunk in chunks:
            page_num = chunk["metadata"]["page"] + 1
            text = chunk.get("text", "").strip()
            if text:
                page_text_map[page_num] = text
        logger.info(f"  [pymupdf4llm] Extracted {len(page_text_map)} pages.")
    except Exception as e:
        logger.warning(f"  [pymupdf4llm] Failed: {e}. Using pdfplumber.")
        return _extract_text_by_page_pdfplumber(pdf_path)

    # Column-aware pass: groups text by detected column positions so
    # org charts and team pages are not interleaved horizontally.
    try:
        doc = fitz.open(pdf_path)
        for i in range(len(doc)):
            col_text = _extract_columnar_layout(doc[i])
            if col_text:
                existing = page_text_map.get(i + 1, "")
                page_text_map[i + 1] = col_text + ("\n\n" + existing if existing else "")
        doc.close()
    except Exception as e:
        logger.warning(f"  [COLUMN] Column pass failed: {e}")

    return [
        {"text": t, "page": p}
        for p, t in sorted(page_text_map.items()) if t.strip()
    ]


def _enrich_with_ocr(pdf_path: str, page_text_map: dict[int, str]) -> None:
    """
    In-place: supplements page_text_map with RapidOCR results.
    - Runs OCR on every significant non-portrait image (charts, graphs, diagrams).
    - Runs full-page OCR on pages that have no text layer at all.
    """
    try:
        doc         = fitz.open(pdf_path)
        total_pages = len(doc)
        doc.close()
    except Exception:
        return

    for page_num in range(1, total_pages + 1):
        # Chart/graph image OCR
        chart_text = _extract_chart_text_from_page(pdf_path, page_num)
        if chart_text:
            existing = page_text_map.get(page_num, "")
            page_text_map[page_num] = (
                existing + "\n\n[Images]\n" + chart_text
            ).strip()

        # Full-page OCR for pages with no text at all
        if not page_text_map.get(page_num, "").strip():
            logger.info(f"    Page {page_num}: no text layer — running full-page OCR.")
            try:
                doc     = fitz.open(pdf_path)
                pix     = doc[page_num - 1].get_pixmap(dpi=150)
                ocr_out = extract_text_with_ocr(pix)
                doc.close()
                if ocr_out and ocr_out.strip():
                    page_text_map[page_num] = ocr_out
                    logger.info(f"    → OCR: {len(ocr_out)} chars.")
            except Exception as e:
                logger.warning(f"    [OCR] Page {page_num}: {e}")


def extract_text_by_page(pdf_path: str) -> list[dict]:
    """
    Full extraction pipeline per page.

    Priority:
      1. Docling  — ML layout + TableFormer + OCR (best quality)
      2. pymupdf4llm + adaptive column detection  (fast fallback)
      3. pdfplumber multi-strategy  (last resort)

    All paths are then enriched with RapidOCR on embedded chart/graph images
    and full-page OCR on any pages that still have no text.
    """
    # ── Primary: Docling ──────────────────────────────────────────────────────
    pages = _extract_by_page_docling(pdf_path)

    if not pages:
        # ── Fallback: pymupdf4llm + column-aware ──────────────────────────────
        pages = _extract_by_page_pymupdf4llm(pdf_path)

    # Build mutable map for the OCR enrichment step
    page_text_map: dict[int, str] = {p["page"]: p["text"] for p in pages}

    # ── Supplement: chart image OCR + full-page OCR for empty pages ──────────
    _enrich_with_ocr(pdf_path, page_text_map)

    return [
        {"text": page_text_map[p], "page": p}
        for p in sorted(page_text_map)
        if page_text_map[p].strip()
    ]


# ── CHANGE 4: Token-aware semantic chunking ───────────────────────────────────
# Original used character-level fixed-size windows — cuts mid-sentence,
# destroys semantic coherence, and hurts retrieval quality.
# RecursiveCharacterTextSplitter respects paragraph → sentence → word order.
# NOTE: Update config.py — CHUNK_SIZE=512, CHUNK_OVERLAP=64 (now token-level).
def chunk_text(text: str) -> list[str]:
    """Split text into semantic chunks respecting sentence boundaries."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=config.CHUNK_SIZE,
        chunk_overlap=config.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""]
    )
    chunks = splitter.split_text(text)
    return [c.strip() for c in chunks if len(c.strip()) > 50]


# ── CHANGE 5: File hash for change detection ─────────────────────────────────
# Allows index_folder() to skip files that haven't changed since last index,
# avoiding redundant Gemini API calls and duplicate chunk pollution.
def file_hash(path: str) -> str:
    """Return MD5 hash of file contents."""
    with open(path, "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


# ── CHANGE 6: Upsert with exponential backoff ─────────────────────────────────
# Original used collection.add() which:
#   a) Creates duplicates on re-index (pollutes retrieval results)
#   b) Has no retry — one Gemini rate-limit error crashes the whole job
# upsert() is idempotent. Retry with backoff handles transient API failures.
def upsert_with_retry(collection, ids, documents, metadatas, max_retries=5):
    """Upsert a batch into ChromaDB with robust handling for Gemini 429 rate limits."""
    for attempt in range(max_retries):
        try:
            collection.upsert(ids=ids, documents=documents, metadatas=metadatas)
            return
        except Exception as e:
            err_str = str(e)
            if attempt == max_retries - 1:
                raise
            
            # Detect Gemini Rate Limit / Quota Exceeded error
            if "429" in err_str or "quota" in err_str.lower() or "limit" in err_str.lower():
                # The Gemini free tier requires a cooldown (usually 15-20s)
                wait = 20
                logger.warning(
                    f"Gemini API rate limit hit. Waiting {wait}s for cooldown before retry {attempt + 1}/{max_retries}..."
                )
            else:
                # Exponential backoff for other transient errors
                wait = 2 ** attempt
                logger.warning(
                    f"Retry {attempt + 1}/{max_retries} after transient error: {e}. Waiting {wait}s..."
                )
                
            time.sleep(wait)


# ── CHANGE 7: index_folder rebuilt with all improvements ─────────────────────
def index_folder(folder_name: str, clear_first: bool = False):
    """Index all PDFs in documents/<folder_name> into ChromaDB."""
    folder_path = os.path.join(config.DOCUMENTS_PATH, folder_name)
    if not os.path.isdir(folder_path):
        logger.warning(f"Folder not found: {folder_path}")
        return

    pdf_files = [f for f in os.listdir(folder_path) if f.lower().endswith(".pdf")]
    if not pdf_files:
        logger.warning(f"No PDFs in {folder_path}")
        return

    logger.info(f"Indexing folder: {folder_name} ({len(pdf_files)} PDFs)")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS[folder_name]
    gemini_ef = get_gemini_ef()

    if clear_first:
        try:
            client.delete_collection(name=collection_name)
            logger.info(f"Cleared existing collection for '{folder_name}'")
        except ValueError:
            pass

    collection = client.get_or_create_collection(
        name=collection_name,
        embedding_function=gemini_ef,
        metadata={"hnsw:space": "cosine"},
    )

    for pdf_file in pdf_files:
        pdf_path = os.path.join(folder_path, pdf_file)
        current_hash = file_hash(pdf_path)

        # Skip files that haven't changed since last index (CHANGE 5)
        existing = collection.get(
            where={"source": pdf_file},
            limit=1,
            include=["metadatas"]
        )
        if existing["ids"] and existing["metadatas"][0].get("file_hash") == current_hash:
            logger.info(f"  Skipping unchanged: {pdf_file}")
            continue

        logger.info(f"  Processing: {pdf_file}")

        # Use per-page extraction (CHANGE 3)
        pages = extract_text_by_page(pdf_path)
        if not pages:
            logger.warning(f"  No text extracted from {pdf_file}")
            continue

        ids, chunks, metadatas = [], [], []

        for page_data in pages:
            page_chunks = chunk_text(page_data["text"])  # CHANGE 4
            for i, chunk in enumerate(page_chunks):
                # Chunk ID now includes page number for traceability
                chunk_id = f"{folder_name}::{pdf_file}::p{page_data['page']}::chunk_{i}"
                ids.append(chunk_id)
                chunks.append(chunk)
                # CHANGE 7: metadata now includes page + file_hash
                metadatas.append({
                    "source": pdf_file,
                    "folder": folder_name,
                    "page": page_data["page"],
                    "chunk_index": i,
                    "file_hash": current_hash,
                })

        logger.info(f"    -> {len(chunks)} chunks across {len(pages)} pages")

        # Upsert in batches with retry (CHANGE 6)
        batch_size = 100
        for b in range(0, len(ids), batch_size):
            upsert_with_retry(
                collection,
                ids=ids[b: b + batch_size],
                documents=chunks[b: b + batch_size],
                metadatas=metadatas[b: b + batch_size],
            )
            # Gentle cooldown delay between batches to protect free-tier Gemini limits
            time.sleep(3)

        logger.info(f"  [OK] Indexed {pdf_file}")  # CHANGE 8: removed duplicate print


def delete_document(folder_name: str, filename: str):
    """Delete a document from disk and remove its chunks from ChromaDB."""
    file_path = os.path.join(config.DOCUMENTS_PATH, folder_name, filename)
    if os.path.exists(file_path):
        os.remove(file_path)
        logger.info(f"Removed file from disk: {file_path}")

    client = get_chroma_client()
    collection_name = config.FOLDER_COLLECTIONS.get(folder_name)
    if collection_name:
        try:
            collection = client.get_collection(name=collection_name)
            collection.delete(where={"source": filename})
            logger.info(f"Removed chunks for '{filename}' from ChromaDB.")
        except ValueError:
            pass


def index_all():
    for folder_name in config.FOLDER_COLLECTIONS:
        index_folder(folder_name)
    logger.info("Indexing complete.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Index documents into ChromaDB")
    parser.add_argument("--folder", choices=list(config.FOLDER_COLLECTIONS.keys()),
                        help="Index a specific folder only")
    args = parser.parse_args()

    if args.folder:
        index_folder(args.folder)
    else:
        index_all()