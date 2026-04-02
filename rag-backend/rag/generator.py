"""
generator.py — Builds the RAG prompt and calls OpenAI for answer generation.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config

from openai import OpenAI


def generate_answer(query: str, retrieved_chunks: list[dict], history: list[dict] = None, authorized_collections: list[str] = None) -> dict:
    """
    Generate an answer for `query` using the retrieved context and conversation history.
    Uses OpenAI's Chat Completions API for multi-turn awareness.
    """
    client = OpenAI(api_key=config.OPENAI_API_KEY, base_url=config.OPENAI_BASE_URL)

    # 1. Build a dynamic system prompt based on the user's authorized areas/roles
    roles_str = ", ".join(authorized_collections) if authorized_collections else "Information Publique"
    
    dynamic_system_prompt = f"""Tu es Wimbee, un assistant virtuel amical et efficace. 
Ton rôle est d'aider les employés en utilisant les documents fournis (Context) ET l'historique de la discussion pour garder le fil de la conversation.

Règles de conduite :
1. **Concision & Directivité** : Sois CONCIS. Va droit au but.
2. **Contexte & Mémoire** : 
   - Pour les informations sur l'entreprise (RH, procédures) : Utilise EXCLUSIVEMENT les documents fournis (Context).
   - Pour le contexte de la discussion (ton interlocuteur, "le/la/les" qui font référence à une question précédente) : Utilise l'historique des messages pour comprendre de quoi l'utilisateur parle.
   - Si une information RH n'est mentionnée ni dans les documents ni dans l'historique, dis simplement : "Désolé, je ne trouve pas cette information."
3. **PAS de Hallucination** : Ne devine jamais un fonctionnement interne qui n'est pas documenté.
4. **Ton Naturel** : Parle comme un collègue serviable.
5. **Citations Systématiques** : Cite TOUJOURS le document source pour les informations extraites (ex: [Source: nom_du_fichier.pdf]).
6. **Domaines Autorisés** : {roles_str}.
"""

    sources = list({chunk["source"] for chunk in retrieved_chunks})
    has_context = len(retrieved_chunks) > 0

    if not has_context:
        return {
            "answer": "Désolé, je n'ai pas d'information à ce sujet dans les documents auxquels j'ai accès.",
            "Documents": [],
            "has_context": False,
        }

    # 2. Format context block with high visibility for filenames
    context_parts = []
    for i, chunk in enumerate(retrieved_chunks, 1):
        context_parts.append(
            f"--- DÉBUT DOCUMENT [{chunk['source']}] ---\n"
            f"Contenu: {chunk['text']}\n"
            f"--- FIN DOCUMENT [{chunk['source']}] ---"
        )
    context_text = "\n\n".join(context_parts)

    # 3. Build messages list for OpenAI starting with the system prompt
    messages = [{"role": "system", "content": dynamic_system_prompt}]

    # 4. Inject conversation history if available
    if history:
        for msg in history:
            role = "assistant" if msg["role"] in ("bot", "assistant", "model") else "user"
            messages.append({"role": role, "content": msg["content"]})

    # 5. Final user message includes the context + exact query
    # The 'retriever' has already contextualized the query if history exists.
    final_user_prompt = f"""Utilise le CONTEXTE ci-dessous pour répondre à la question de l'utilisateur. 
Rappelle-toi : Si l'info n'est pas dans le contexte ou l'historique, dis que tu ne sais pas. Cite TOUJOURS la source.

--- CONTEXTE ---
{context_text}
--- FIN DU CONTEXTE ---

Question de l'utilisateur : {query}
"""
    messages.append({"role": "user", "content": final_user_prompt})

    try:
        response = client.chat.completions.create(
            model=config.GENERATION_MODEL,
            messages=messages,
            temperature=0,
        )
        return {
            "answer": response.choices[0].message.content,
            "Documents": sources,
            "has_context": True,
        }
    except Exception as e:
        print(f"  [GENERATOR] Error generating answer: {e}")
        return {
            "answer": f"Erreur lors de la génération : {str(e)}",
            "Documents": sources,
            "has_context": True,
        }
