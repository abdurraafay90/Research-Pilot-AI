import json
import re
from typing import Any

from app.services.llm import LLMClient
from app.services.vector_store import retrieve_chunks


SYSTEM_PROMPT = """You are a research paper QA assistant.
Answer only from the supplied context chunks. If the context does not contain the answer, say:
"The paper does not provide enough information to answer that from the retrieved context."
Do not use outside knowledge. Keep the answer concise and technical. Cite every factual answer inline with page and section,
for example "(page 4, Methodology)"."""


def _format_context(chunks: list[dict[str, Any]]) -> str:
    parts: list[str] = []
    for chunk in chunks:
        meta = chunk["metadata"]
        parts.append(
            f"[chunk {meta.get('chunk_index')} | page {meta.get('page_number')} | {meta.get('section_name')}]\n"
            f"{chunk['text']}"
        )
    return "\n\n".join(parts)


def answer_question(paper_id: str, question: str, top_k: int = 5) -> dict[str, Any]:
    chunks = retrieve_chunks(paper_id, question, top_k=top_k)
    citations = [
        {
            "page_number": int(chunk["metadata"].get("page_number", 0)),
            "section_name": str(chunk["metadata"].get("section_name", "Unknown")),
            "chunk_index": int(chunk["metadata"].get("chunk_index", 0)),
            "quote_snippet": chunk["text"].strip().replace("\n", " ")[:350],
        }
        for chunk in chunks
    ]
    prompt = f"""Question:
{question}

Context chunks:
{_format_context(chunks)}

Return JSON with:
{{"answer": "grounded answer with citations", "used_chunk_indexes": [0, 1]}}
The used_chunk_indexes values must be chunk_index numbers from the context labels.
"""
    raw = LLMClient().generate(SYSTEM_PROMPT, prompt)
    try:
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?", "", cleaned, flags=re.IGNORECASE).strip()
            cleaned = re.sub(r"```$", "", cleaned).strip()
        data = json.loads(cleaned)
        answer = data.get("answer", raw)
        used = set(data.get("used_chunk_indexes", []))
        if used:
            citations = [citation for citation in citations if citation["chunk_index"] in used] or citations
    except Exception:
        answer = raw.strip()
    if citations and not re.search(r"\bpage\s+\d+|\bp\.\s*\d+", answer, flags=re.IGNORECASE):
        source_text = "; ".join(
            f"page {citation['page_number']}, {citation['section_name']}" for citation in citations[:3]
        )
        answer = f"{answer}\n\nSources: {source_text}."
    return {"answer": answer, "citations": citations}
