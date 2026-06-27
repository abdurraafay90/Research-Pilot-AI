import json
import re
from typing import Any

from app.services.llm import LLMClient


REPORT_FIELDS = [
    "title",
    "authors",
    "year",
    "venue",
    "abstract_summary",
    "one_line_summary",
    "plain_english_summary",
    "technical_summary",
    "problem_statement",
    "key_contributions",
    "methodology",
    "system_architecture_or_algorithm",
    "datasets",
    "experiments",
    "metrics",
    "main_results",
    "limitations_stated",
    "limitations_inferred",
    "future_work_stated",
    "future_work_suggested",
    "related_papers_or_references",
    "implementation_notes",
    "relevance_to_robotics_embodied_ai_edge_ai",
    "overall_relevance_score_out_of_10",
]

QUALITY_FIELDS = ["specificity_score_out_of_10", "vague_sections", "overall_feedback"]

DEFAULT_REPORT: dict[str, Any] = {
    "title": "Not clearly specified in the paper.",
    "authors": "Not clearly specified in the paper.",
    "year": "Not clearly specified in the paper.",
    "venue": "Not clearly specified in the paper.",
    "abstract_summary": "Not clearly specified in the paper.",
    "one_line_summary": "Not clearly specified in the paper.",
    "plain_english_summary": "Not clearly specified in the paper.",
    "technical_summary": "Not clearly specified in the paper.",
    "problem_statement": "Not clearly specified in the paper.",
    "key_contributions": [],
    "methodology": "Not clearly specified in the paper.",
    "system_architecture_or_algorithm": "Not clearly specified in the paper.",
    "datasets": [],
    "experiments": "Not clearly specified in the paper.",
    "metrics": [],
    "main_results": "Not clearly specified in the paper.",
    "limitations_stated": [],
    "limitations_inferred": [],
    "future_work_stated": [],
    "future_work_suggested": [],
    "related_papers_or_references": [],
    "implementation_notes": "Not clearly specified in the paper.",
    "relevance_to_robotics_embodied_ai_edge_ai": "Not clearly specified in the paper.",
    "overall_relevance_score_out_of_10": 0,
}


SYSTEM_PROMPT = """You analyze research papers with strict grounding.
Only use the provided excerpts. Do not invent datasets, metrics, numbers, authors, venues, or claims.
When information is absent, write "Not clearly specified in the paper."
Return valid JSON only, without markdown fences."""


def _context_block(chunks: list[dict[str, Any]], max_chars: int = 16000) -> str:
    parts: list[str] = []
    used = 0
    for item in chunks:
        meta = item["metadata"]
        label = f"[chunk {meta.get('chunk_index')} | page {meta.get('page_number')} | {meta.get('section_name')}]"
        text = item["text"].strip()
        addition = f"{label}\n{text}\n"
        if used + len(addition) > max_chars:
            break
        used += len(addition)
        parts.append(addition)
    return "\n".join(parts)


def _extract_json(text: str) -> dict[str, Any]:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?", "", text, flags=re.IGNORECASE).strip()
        text = re.sub(r"```$", "", text).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, flags=re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def _json_agent(llm: LLMClient, task: str, chunks: list[dict[str, Any]], fields: list[str]) -> dict[str, Any]:
    prompt = f"""Task: {task}

Return a JSON object with exactly these keys:
{json.dumps(fields)}

Use concise but specific technical language. Include source hints like "(page 3, Methodology)" where useful.

Excerpts:
{_context_block(chunks)}
"""
    raw = llm.generate(SYSTEM_PROMPT, prompt)
    return _extract_json(raw)


def json_from_prompt(llm: LLMClient, task: str, prompt: str) -> dict[str, Any]:
    raw = llm.generate(SYSTEM_PROMPT, f"Task: {task}\n\n{prompt}")
    return _extract_json(raw)


def metadata_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(llm, "Extract bibliographic metadata.", chunks, ["title", "authors", "year", "venue"])


def summary_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(
        llm,
        "Summarize the paper, its problem, and contributions.",
        chunks,
        [
            "abstract_summary",
            "one_line_summary",
            "plain_english_summary",
            "technical_summary",
            "problem_statement",
            "key_contributions",
        ],
    )


def methodology_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(
        llm,
        "Analyze methodology, architecture, algorithm, and implementation details.",
        chunks,
        ["methodology", "system_architecture_or_algorithm", "implementation_notes"],
    )


def experiment_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(
        llm,
        "Extract datasets, experiments, metrics, and main results.",
        chunks,
        ["datasets", "experiments", "metrics", "main_results"],
    )


def limitation_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(
        llm,
        "Separate stated limitations, inferred limitations, stated future work, and suggested future work.",
        chunks,
        ["limitations_stated", "limitations_inferred", "future_work_stated", "future_work_suggested"],
    )


def related_work_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(llm, "Extract related work and cited papers mentioned in the excerpts.", chunks, ["related_papers_or_references"])


def relevance_agent(llm: LLMClient, chunks: list[dict[str, Any]]) -> dict[str, Any]:
    return _json_agent(
        llm,
        "Assess relevance to robotics, embodied AI, and edge AI. Score 0 to 10.",
        chunks,
        ["relevance_to_robotics_embodied_ai_edge_ai", "overall_relevance_score_out_of_10"],
    )


def critic_agent(llm: LLMClient, draft_report: dict[str, Any], chunks: list[dict[str, Any]]) -> dict[str, Any]:
    prompt = f"""Review and improve this draft report using the excerpts.

Checks:
- Is the report too vague?
- Are methodology and results specific?
- Are limitations separated into stated and inferred?
- Does the report avoid unsupported claims?
- Are source page or section hints included where appropriate?

Return one valid JSON object containing all required fields. Preserve "Not clearly specified in the paper." where evidence is missing.

Required fields:
{json.dumps(REPORT_FIELDS)}

Draft:
{json.dumps(draft_report, ensure_ascii=True)}

Excerpts:
{_context_block(chunks, max_chars=12000)}
"""
    raw = llm.generate(SYSTEM_PROMPT, prompt)
    improved = _extract_json(raw)
    final_report = DEFAULT_REPORT.copy()
    final_report.update({key: improved.get(key, final_report[key]) for key in REPORT_FIELDS})
    return final_report


def quality_checker_agent(llm: LLMClient, report: dict[str, Any], chunks: list[dict[str, Any]]) -> dict[str, Any]:
    prompt = f"""Evaluate this generated paper report for specificity and grounding.

Return valid JSON with exactly:
{{
  "specificity_score_out_of_10": 1-10,
  "vague_sections": [
    {{"field": "methodology", "issue": "why vague", "retrieval_query": "better search query"}}
  ],
  "overall_feedback": "brief feedback"
}}

Only mark a section vague if it lacks concrete paper-specific details, says generic things, or misses available evidence.
Use field names from this list:
{json.dumps(REPORT_FIELDS)}

Report:
{json.dumps(report, ensure_ascii=True)}

Evidence excerpts:
{_context_block(chunks, max_chars=10000)}
"""
    result = json_from_prompt(llm, "Score report quality and identify vague sections.", prompt)
    result.setdefault("specificity_score_out_of_10", 5)
    result.setdefault("vague_sections", [])
    result.setdefault("overall_feedback", "")
    return result


def regenerate_sections_agent(
    llm: LLMClient,
    report: dict[str, Any],
    weak_fields: list[str],
    chunks: list[dict[str, Any]],
) -> dict[str, Any]:
    if not weak_fields:
        return {}
    prompt = f"""Regenerate only the weak report sections listed below using the evidence excerpts.

Weak fields:
{json.dumps(weak_fields)}

Return valid JSON containing only those fields. Be concrete, cite source hints like "(page 4, Results)", and write
"Not clearly specified in the paper." when evidence is missing. Do not invent benchmark numbers, datasets, or claims.

Current report:
{json.dumps(report, ensure_ascii=True)}

Evidence excerpts:
{_context_block(chunks, max_chars=14000)}
"""
    result = json_from_prompt(llm, "Regenerate weak report sections.", prompt)
    return {field: result[field] for field in weak_fields if field in result}
