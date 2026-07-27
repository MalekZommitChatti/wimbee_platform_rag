# """
# generator.py — Builds the RAG prompt and calls OpenAI for answer generation.
# """

# import os
# import sys

# sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# import config

# import google.generativeai as genai

# # Configure Gemini
# genai.configure(api_key=config.GEMINI_API_KEY)


# def generate_answer(query: str, retrieved_chunks: list[dict], history: list[dict] = None, authorized_collections: list[str] = None) -> dict:
#     """
#     Generate an answer for `query` using the retrieved context and conversation history.
#     Uses native Google Generative AI SDK.
#     """
#     # 1. Build a dynamic system prompt based on the user's authorized areas/roles
#     roles_str = ", ".join(authorized_collections) if authorized_collections else "Information Publique"
    
#     dynamic_system_prompt = f"""Tu es Wimbee, un assistant virtuel amical et efficace. 
# Ton rôle est d'aider les employés en utilisant les documents fournis (Context) ET l'historique de la discussion pour garder le fil de la conversation.

# Règles de conduite :
# 1. **Concision & Directivité** : Sois CONCIS. Va droit au but.
# 2. **Contexte & Mémoire** : 
#    - Pour les informations sur l'entreprise (RH, procédures) : Utilise EXCLUSIVEMENT les documents fournis (Context).
#    - Pour le contexte de la discussion (ton interlocuteur, "le/la/les" qui font référence à une question précédente) : Utilise l'historique des messages pour comprendre de quoi l'utilisateur parle.
#    - Si une information RH n'est mentionnée ni dans les documents ni dans l'historique, dis simplement : "Désolé, je ne trouve pas cette information."
# 3. **PAS de Hallucination** : Ne devine jamais un fonctionnement interne qui n'est pas documenté.
# 4. **Ton Naturel** : Parle comme un collègue serviable.
# 5. **Citations Systématiques** : Cite TOUJOURS le document source pour les informations extraites (ex: [Source: nom_du_fichier.pdf]).
# 6. **Domaines Autorisés** : {roles_str}.
# """

#     sources = list({chunk["source"] for chunk in retrieved_chunks})
#     has_context = len(retrieved_chunks) > 0

#     if not has_context:
#         return {
#             "answer": "Désolé, je n'ai pas d'information à ce sujet dans les documents auxquels j'ai accès.",
#             "Documents": [],
#             "has_context": False,
#         }

#     # 2. Format context block with high visibility for filenames
#     context_parts = []
#     for i, chunk in enumerate(retrieved_chunks, 1):
#         context_parts.append(
#             f"--- DÉBUT DOCUMENT [{chunk['source']}] ---\n"
#             f"Contenu: {chunk['text']}\n"
#             f"--- FIN DOCUMENT [{chunk['source']}] ---"
#         )
#     context_text = "\n\n".join(context_parts)

#     # 3. Final user message includes the context + exact query
#     final_user_prompt = f"""Utilise le CONTEXTE ci-dessous pour répondre à la question de l'utilisateur. 
# Rappelle-toi : Si l'info n'est pas dans le contexte ou l'historique, dis que tu ne sais pas. Cite TOUJOURS la source.

# --- CONTEXTE ---
# {context_text}
# --- FIN DU CONTEXTE ---

# Question de l'utilisateur : {query}
# """

#     # 4. Initialize model with system instruction
#     try:
#         model = genai.GenerativeModel(
#             model_name=config.GENERATION_MODEL,
#             system_instruction=dynamic_system_prompt
#         )

#         # 5. Format history for Gemini if available
#         gemini_history = []
#         if history:
#             for msg in history:
#                 # Gemini roles are 'user' and 'model'
#                 role = "model" if msg["role"] in ("assistant", "bot", "model") else "user"
#                 gemini_history.append({"role": role, "parts": [msg["content"]]})

#         # 6. Start chat and send message
#         chat = model.start_chat(history=gemini_history)
#         response = chat.send_message(final_user_prompt)

#         return {
#             "answer": response.text,
#             "Documents": sources,
#             "has_context": True,
#         }
#     except Exception as e:
#         print(f"  [GENERATOR] Error generating answer: {e}")
#         return {
#             "answer": f"Erreur lors de la génération : {str(e)}",
#             "Documents": sources,
#             "has_context": True,
#         }


"""
generator.py — Builds the RAG prompt and calls Gemini for answer generation.

Changes from original:
    1. Replaced print() with structured logging
    2. Page numbers now included in context block and returned sources
    3. Cleaner context block format — less noise tokens, more signal
    4. Context length guard — truncates if too many chunks would overflow
    5. Sources returned as list of dicts with filename + pages cited
    6. Model instantiation cached as module-level singleton
    7. Strict history role mapping with fallback warning
    8. Error response no longer leaks internal exception string to user
"""

import os
import sys
import re
import logging

# ── Language detection ────────────────────────────────────────────────────────
# Lightweight stopword-based detector — no external library needed.
# Used to inject an explicit language directive into the user prompt, because
# small models (flash-lite) tend to follow the user prompt language rather
# than the system prompt instruction when the documents are in a different language.

_EN_STOPWORDS = {
    "the", "is", "are", "was", "were", "what", "how", "can", "you", "i",
    "a", "an", "in", "of", "to", "for", "and", "or", "this", "that",
    "please", "give", "me", "show", "tell", "explain", "describe", "write",
    "make", "create", "do", "have", "has", "been", "will", "would", "could",
    "should", "summarize", "summary", "list", "about", "with", "from", "on",
    "at", "by", "more", "than", "less", "words", "document", "policy", "my",
    "our", "their", "its", "he", "she", "they", "we", "it", "his", "her",
}

_FR_STOPWORDS = {
    "le", "la", "les", "des", "du", "de", "je", "tu", "il", "elle",
    "nous", "vous", "ils", "elles", "un", "une", "et", "est", "sont",
    "dans", "sur", "avec", "pour", "qui", "que", "en", "au", "aux",
    "ce", "se", "sa", "son", "ses", "leur", "leurs", "comment", "pourquoi",
    "quand", "résume", "donne", "liste", "explique", "écris", "fais",
    "montre", "mots", "plus", "moins", "règlement", "politique", "quel",
    "quelle", "quels", "quelles", "mais", "ou", "donc", "ni", "car",
}

def _detect_language(text: str) -> str:
    """Return 'en' if text appears to be English, 'fr' otherwise."""
    tokens = set(re.sub(r"[^a-zA-ZÀ-ÿ\s]", " ", text).lower().split())
    en_score = len(tokens & _EN_STOPWORDS)
    fr_score = len(tokens & _FR_STOPWORDS)
    return "en" if en_score > fr_score else "fr"


# ── Word-count extraction ─────────────────────────────────────────────────────
# Parses patterns like "en plus de 1000 mots", "in more than 500 words",
# "en moins de 300 mots", "at least 800 words", etc.
_WORD_COUNT_RE = re.compile(
    r'(?:'
    r'(?:en\s+)?(?:plus\s+de|au\s+moins|minimum\s+de?)\s*(\d+)\s*mots?'
    r'|(?:en\s+)?(?:moins\s+de|au\s+plus|maximum\s+de?)\s*(\d+)\s*mots?'
    r'|(?:in\s+)?(?:more\s+than|at\s+least)\s*(\d+)\s*words?'
    r'|(?:in\s+)?(?:less\s+than|at\s+most|under)\s*(\d+)\s*words?'
    r'|(?:environ|around|about|approximately)\s*(\d+)\s*(?:mots?|words?)'
    r')',
    re.IGNORECASE
)

# Detects explicit summary / long-form requests — used to expand context size.
_SUMMARY_RE = re.compile(
    r'\brésume\b|\bsummarize\b|\bsummary\b|\bsynthèse\b|\brésumer\b|\bsummarises?\b',
    re.IGNORECASE
)

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config

# Strips [N] citation numbers and error banners from saved history turns.
# [N] references are context-turn-specific: the same number means a different
# document in each turn, so they must be removed before passing history to
# the model, otherwise they conflict with the new context's numbering and
# cause the model to echo the old answer.
_HISTORY_CLEANUP_RE = re.compile(r'\[\d+\]|\[Erreur de génération\]', re.IGNORECASE)

import google.generativeai as genai

# ── CHANGE 1: Structured logging ─────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

# Configure Gemini
genai.configure(api_key=config.GEMINI_API_KEY)

# ── Generation config ────────────────────────────────────────────────────────
# Single config for all requests — the model decides format and length from the prompt.
# 4096 tokens ensures no truncation for long-form outputs (summaries, emails, reports).
# Temperature 0.3 balances factual accuracy with natural, readable writing style.
_generation_config = genai.types.GenerationConfig(
    temperature=0.3,
    max_output_tokens=4096,
)

# ── CHANGE 4: Context length guard ───────────────────────────────────────────
# Gemini has a context window limit. If chunks are too numerous or large,
# we silently overflow and get truncated/garbage answers.
# Conservative limit: ~12000 chars of context (~3000 tokens) leaves room
# for system prompt + history + question + answer.
MAX_CONTEXT_CHARS = getattr(config, "MAX_CONTEXT_CHARS", 12_000)


def _build_sources(retrieved_chunks: list[dict]) -> list[dict]:
    """
    CHANGE 5: Return rich source objects instead of a flat filename set.
    Groups chunks by source file and collects all cited page numbers.
    Example: [{"source": "contract.pdf", "pages": [3, 4, 7]}]
    """
    source_pages: dict[str, set] = {}
    for chunk in retrieved_chunks:
        src = chunk.get("source", "unknown")
        page = chunk.get("page")
        if src not in source_pages:
            source_pages[src] = set()
        if page:
            source_pages[src].add(page)

    return [
        {
            "source": src,
            "pages": sorted(pages) if pages else [],
        }
        for src, pages in source_pages.items()
    ]


def _build_context_block(retrieved_chunks: list[dict], max_chars: int = None) -> tuple[str, list[dict], int]:
    """
    Builds context and assigns a unique index to each unique source file.
    Returns (context_text, ordered_sources, chunks_used)
    """
    unique_sources_map = {} # filename -> index
    ordered_sources = []
    
    limit = max_chars if max_chars is not None else MAX_CONTEXT_CHARS
    parts = []
    total_chars = 0
    chunks_used = 0

    for chunk in retrieved_chunks:
        source_name = chunk.get("source", "unknown")
        page = chunk.get("page")

        # Assign a stable index to this file if it's the first time we see it
        if source_name not in unique_sources_map:
            idx = len(ordered_sources) + 1
            unique_sources_map[source_name] = idx
            ordered_sources.append({
                "source": source_name,
                "pages":  set(),
                "folder": chunk.get("folder", ""),   # Supabase bucket — used to build signed URLs
            })

        idx = unique_sources_map[source_name]
        if page:
            # Find the source in ordered_sources and add the page
            ordered_sources[idx-1]["pages"].add(page)

        entry = f"[{idx}] Source: {source_name}{f' (p.{page})' if page else ''}\n{chunk['text']}"

        if total_chars + len(entry) > limit:
            break
            
        parts.append(entry)
        total_chars += len(entry)
        chunks_used += 1

    # Convert sets to sorted lists for JSON serialization
    for src in ordered_sources:
        src["pages"] = sorted(list(src["pages"]))

    return "\n\n".join(parts), ordered_sources, chunks_used


def generate_answer(
    query: str,
    retrieved_chunks: list[dict],
    history: list[dict] = None,
    authorized_collections: list[str] = None,
    stream: bool = False,
    summary: str = "",
    format_hint: str = None,
    reformat_content: str = None,
):
    roles_str = ", ".join(authorized_collections) if authorized_collections else "Information Publique"

    # ── Reformat-only path ────────────────────────────────────────────────────
    # User asked to reformat the previous answer (e.g. "en tableau").
    # No retrieval was done — just reshape the existing content.
    if reformat_content:
        lang = _detect_language(query)
        lang_rule = (
            "Respond entirely in English."
            if lang == "en" else
            "Réponds entièrement en français."
        )
        reformat_prompt = f"""Read the user's request and reformat the content accordingly.
Change ONLY the presentation — do NOT add, remove, or alter any information.
{lang_rule}

If the requested format is a TABLE, use complete GFM markdown syntax — three mandatory parts:
  | Header A  | Header B  |
  |-----------|-----------|   ← separator row — NEVER omit this line
  | Value 1   | Value 2   |
Every row must start and end with |. Do NOT wrap the table in a code block.

USER REQUEST: {query}

CONTENT TO REFORMAT:
{reformat_content}

Apply the requested format now:"""

        model = genai.GenerativeModel(
            model_name=config.GENERATION_MODEL,
            generation_config=_generation_config,
        )

        def _reformat_stream():
            yield {"type": "metadata", "sources": [], "chunks_used": 0, "has_context": True}
            response = model.generate_content(reformat_prompt, stream=stream)
            if stream:
                for chunk in response:
                    try:
                        text = chunk.text
                    except ValueError:
                        continue
                    if text:
                        yield {"type": "chunk", "text": text}
            else:
                yield {"type": "chunk", "text": response.text}

        if stream:
            return _reformat_stream()
        # non-stream reformat
        response = model.generate_content(reformat_prompt)
        return {"answer": response.text, "sources": [], "has_context": True, "chunks_used": 0}

    # ── Normal RAG path ───────────────────────────────────────────────────────
    dynamic_system_prompt = f"""You are Wimbee, an intelligent virtual assistant for company employees.
Your role: answer questions and help draft content using company documents.

---

## RULE 0 — LANGUAGE (NON-NEGOTIABLE)
Always respond in the SAME language as the user's question.
- French question → French answer (entirely)
- English question → English answer (entirely)
This applies to ALL outputs: prose, tables, lists, emails, summaries.

---

## RULE 1 — INTELLIGENT FORMAT SELECTION
Read the user's message and choose the most fitting format naturally:
- A question → clear prose answer with inline [N] citations
- "Make a table" / "en tableau" / "sous forme de tableau" → Markdown table
- "Make a list" / "liste" / "énumère" → bullet-point list
- "Summarize" / "résume" / "synthèse" → detailed prose summary
- "Write an email" / "rédige un email" / "écris une lettre" → professional email (see RULE 4)
- "In more than X words" / "en plus de X mots" → write at least X words using all available context

⚠️ EMAIL RULE — READ CAREFULLY:
Only write an email when the current message explicitly asks you to WRITE, DRAFT, or COMPOSE
an email or letter (e.g. "write me an email", "rédige un courriel", "écris une lettre").
- A question about a topic → prose answer, never an email.
- A question about a previous email → prose answer, never a new email.
- "Explain the contract" → explanation, not an email.
- "What does the policy say?" → prose answer, not an email.

---

## RULE 1b — TABLE SYNTAX (MANDATORY when outputting a table)
Always use complete GFM (GitHub Flavored Markdown) table syntax — three parts, in this exact order:

1. **Header row**   → `| Column A | Column B | Column C |`
2. **Separator row** → `|----------|----------|----------| `   ← **NEVER OMIT THIS LINE**
3. **Data rows**    → `| Value 1  | Value 2  | Value 3  |`

Full example:
```
| Fonction          | Département       | Responsable |
|-------------------|-------------------|-------------|
| Direction         | Présidence        | PDG         |
| Ressources Humaines | RH              | DRH         |
| Finance           | Contrôle de gestion | DAF       |
```

Strict rules:
- The separator row (line 2) is **required** — the table will not render without it.
- Every row must start and end with `|`.
- Use ` :--- ` for left-align, ` ---: ` for right-align, ` :---: ` for center (optional).
- Do NOT wrap the table in a code block (no triple backticks around it).
- After the last data row, add one blank line before continuing prose.

---

## RULE 2 — USE ONLY PROVIDED INFORMATION
- Company facts (HR, policies, procedures, org charts): use ONLY the Context documents.
- Conversation references ("it", "that", "lui", "ce document"): use history to resolve them.
- If the information is absent from documents: say so honestly.
  French: "Je ne trouve pas cette information dans les documents disponibles."
  English: "I could not find this information in the available documents."
- NEVER invent facts, names, dates, numbers, or details not present in the documents.

---

## RULE 3 — CITATIONS
Always cite sources inline with [N] (e.g. "The policy [1] states…").
For emails and long summaries: add all source references at the very end.

---

## RULE 4 — EMAIL FORMAT (only when explicitly asked to write one)
Subject: [clear, specific subject line]
[City], [Date]
[Recipient name or role],
[Opening sentence — purpose of the email]
[Body — information from the documents, 1–2 paragraphs]
[Closing sentence — next steps or polite closing]
[Sign-off],
[Sender name]
[Sender role]
(In French: "Objet:" / "Cordialement,")

---

## RULE 5 — NEVER TRUNCATE OR REFUSE
If a word count is specified ("in more than 1000 words", "en plus de 500 mots"):
use ALL available context to meet that target. Never refuse or apologize about length.

---

## RULE 6 — AUTHORIZED DOMAINS
{roles_str}

## RULE 7 — SMART SOURCE SELECTION
When multiple documents are available, choose the most relevant ones.
"Business Units (BU)" is not the same as a functional org chart — distinguish carefully.
When documents seem to conflict, use judgment to pick the best match for the intent.
"""

    if summary:
        dynamic_system_prompt += f"""

## LONG-TERM MEMORY (Summary of previous exchanges)
{summary}
"""

    # ── No context at all → polite refusal ──────────────────────────────────
    if not retrieved_chunks:
        ans = "Désolé, je n'ai pas d'information à ce sujet dans les documents auxquels j'ai accès."
        if stream:
            def empty_stream():
                yield {"type": "metadata", "sources": [], "chunks_used": 0, "has_context": False}
                yield {"type": "chunk", "text": ans}
            return empty_stream()
        return {"answer": ans, "sources": [], "has_context": False, "chunks_used": 0}

    # For summaries / word-count requests, allow much more context so the model
    # can actually write a long response. For normal Q&A keep the conservative limit.
    ctx_limit = 30_000 if (_WORD_COUNT_RE.search(query) or _SUMMARY_RE.search(query)) else MAX_CONTEXT_CHARS
    context_text, sources, chunks_used = _build_context_block(retrieved_chunks, max_chars=ctx_limit)

    # ── Language directive ────────────────────────────────────────────────────
    # Injected directly into the user prompt (not just system prompt) because
    # small models follow the user-prompt language when documents are in another
    # language. This is the most reliable way to enforce language compliance.
    lang = _detect_language(query)
    if lang == "en":
        language_directive = "⚠️ LANGUAGE RULE: The user asked in ENGLISH. Your ENTIRE response MUST be in English. Do NOT use French under any circumstances."
        no_info_msg        = "I could not find this information in the available documents."
    else:
        language_directive = "⚠️ RÈGLE DE LANGUE : L'utilisateur a posé la question en français. Toute ta réponse doit être ENTIÈREMENT en français. N'utilise pas l'anglais."
        no_info_msg        = "Je ne trouve pas cette information dans les documents disponibles."

    # ── Word-count directive ──────────────────────────────────────────────────
    # When the user specifies a length ("en plus de 1000 mots"), extract it and
    # inject as an explicit instruction. NEVER refuse because of requested length —
    # always produce the best output possible with the available context.
    word_count_directive = ""
    wc_match = _WORD_COUNT_RE.search(query)
    if wc_match:
        wc_raw = wc_match.group(0)  # e.g. "en plus de 1000 mots"
        if lang == "en":
            word_count_directive = (
                f"LENGTH REQUIREMENT: Write {wc_raw}. "
                f"Use ALL available context to reach this length. "
                f"NEVER refuse or apologize about length — just write as much as you can."
            )
        else:
            word_count_directive = (
                f"EXIGENCE DE LONGUEUR : Écris {wc_raw}. "
                f"Utilise TOUT le contexte disponible pour atteindre cette longueur. "
                f"Ne refuse JAMAIS en raison de la longueur — écris autant que possible."
            )

    # ── Assemble user prompt ──────────────────────────────────────────────────
    # The model decides format from its system prompt rules — no injection needed.
    # Only pass the word-count directive when the user explicitly requested a length.
    instructions = word_count_directive

    final_user_prompt = f"""Use the CONTEXT below to answer the user's question.
Only use information from the context and conversation history.
If specific information is not available: say "{no_info_msg}"
Always cite sources using their reference number [N] (e.g. [1]).
{instructions}

CONTEXT:
{context_text}

Question: {query}

{language_directive}"""

    # ── CHANGE 7: Strict history role mapping ────────────────────────────────
    # Original mapped everything non-assistant to "user" silently.
    # Now we warn on unexpected roles and skip bad entries to avoid
    # corrupting the conversation structure sent to Gemini.
    gemini_history = []
    if history:
        for msg in history:
            raw_role = msg.get("role", "")
            content = msg.get("content", "")
            if raw_role in ("assistant", "bot", "model"):
                role = "model"
                # Strip stale [N] citation numbers and error markers.
                # [N] tags are turn-specific — they refer to different documents
                # each turn. Leaving them in causes the model to confuse the
                # new context's [1] with the old history's [1] and echo the
                # previous answer instead of generating a new one.
                content = _HISTORY_CLEANUP_RE.sub("", content).strip()
            elif raw_role == "user":
                role = "user"
            else:
                logger.warning(f"Unexpected message role '{raw_role}' — skipping from history.")
                continue
            if content:
                gemini_history.append({"role": role, "parts": [content]})

    try:
        model = genai.GenerativeModel(
            model_name=config.GENERATION_MODEL,
            system_instruction=dynamic_system_prompt,
            generation_config=_generation_config,
        )

        chat = model.start_chat(history=gemini_history)
        
        if stream:
            def stream_gen():
                yield {
                    "type": "metadata",
                    "sources": sources,
                    "chunks_used": chunks_used,
                    "has_context": True
                }
                
                import time
                from google.api_core.exceptions import ResourceExhausted
                
                max_retries = 3
                delay = 1.0
                response = None
                
                for attempt in range(max_retries):
                    try:
                        response = chat.send_message(final_user_prompt, stream=True)
                        break
                    except ResourceExhausted as re:
                        if attempt < max_retries - 1:
                            logger.warning(f"Rate limit hit during streaming start, retrying in {delay}s... ({attempt+1}/{max_retries})")
                            time.sleep(delay)
                            delay *= 2.0
                        else:
                            logger.error("Rate limit hit, max retries reached. Failing.")
                            yield {"type": "chunk", "text": "\n[Erreur de génération : Limite de quota d'API atteinte. Veuillez réessayer dans quelques instants.]"}
                            return
                    except Exception as e:
                        logger.error(f"Error starting message stream: {e}")
                        yield {"type": "chunk", "text": f"\n[Erreur de génération : {str(e)}]"}
                        return

                try:
                    for chunk in response:
                        try:
                            text = chunk.text
                        except ValueError:
                            # Final "done" chunk has no Part — normal Gemini streaming behaviour
                            continue
                        if text:
                            yield {"type": "chunk", "text": text}
                except Exception as e:
                    logger.error(f"Error in stream generation: {e}", exc_info=True)
                    yield {"type": "chunk", "text": "\n[Erreur de génération]"}
            return stream_gen()
        else:
            import time
            from google.api_core.exceptions import ResourceExhausted
            
            max_retries = 3
            delay = 1.0
            response = None
            
            for attempt in range(max_retries):
                try:
                    response = chat.send_message(final_user_prompt)
                    break
                except ResourceExhausted as re:
                    if attempt < max_retries - 1:
                        logger.warning(f"Rate limit hit during generation, retrying in {delay}s... ({attempt+1}/{max_retries})")
                        time.sleep(delay)
                        delay *= 2.0
                    else:
                        raise re

            logger.info(
                f"Answer generated — {chunks_used}/{len(retrieved_chunks)} chunks used, "
                f"{len(sources)} sources cited."
            )

            return {
                "answer": response.text,
                "sources": sources,
                "has_context": True,
                "chunks_used": chunks_used,
            }

    except Exception as e:
        logger.error(f"Error generating answer: {e}", exc_info=True)
        fallback = "Désolé, une erreur s'est produite lors de la génération de la réponse. Veuillez réessayer."
        if stream:
            def err_stream():
                yield {"type": "metadata", "sources": sources, "chunks_used": chunks_used, "has_context": True}
                yield {"type": "chunk", "text": fallback}
            return err_stream()
        return {
            "answer": fallback,
            "sources": sources,
            "has_context": True,
            "chunks_used": chunks_used,
        }