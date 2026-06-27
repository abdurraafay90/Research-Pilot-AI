import json
from typing import Any

from sqlalchemy.orm import Session

from app import models
from app.services import agents
from app.services.llm import LLMClient
from app.services.vector_store import retrieve_chunks


def _latest_report(paper: models.Paper) -> dict[str, Any] | None:
    if not paper.reports:
        return None
    return json.loads(paper.reports[0].report_json)


def _paper_bundle(paper: models.Paper) -> dict[str, Any]:
    report = _latest_report(paper)
    snippets = retrieve_chunks(
        paper.id,
        "problem method dataset metrics results limitations best use case contribution",
        top_k=5,
    )
    return {
        "paper_id": paper.id,
        "title": paper.title or paper.file_name,
        "file_name": paper.file_name,
        "report": report,
        "snippets": [
            {
                "text": item["text"][:1000],
                "page_number": item["metadata"].get("page_number"),
                "section_name": item["metadata"].get("section_name"),
                "chunk_index": item["metadata"].get("chunk_index"),
            }
            for item in snippets
        ],
    }


def _load_papers(db: Session, paper_ids: list[str]) -> list[models.Paper]:
    papers = [db.get(models.Paper, paper_id) for paper_id in paper_ids]
    missing = [paper_id for paper_id, paper in zip(paper_ids, papers) if paper is None]
    if missing:
        raise ValueError(f"Paper not found: {', '.join(missing)}")
    return [paper for paper in papers if paper is not None]


def compare_papers(db: Session, paper_ids: list[str]) -> dict[str, Any]:
    papers = _load_papers(db, paper_ids)
    bundles = [_paper_bundle(paper) for paper in papers]
    prompt = f"""Compare the selected papers using only the provided reports and snippets.

Return valid JSON exactly in this shape:
{{
  "comparison_table": [
    {{
      "paper": "paper title",
      "problem": "...",
      "method": "...",
      "dataset": "...",
      "metrics": "...",
      "main_results": "...",
      "limitations": "...",
      "best_use_case": "..."
    }}
  ],
  "cross_paper_takeaways": ["..."]
}}

Use "Not clearly specified in the paper." for missing evidence. Include page/section hints where available.

Selected papers:
{json.dumps(bundles, ensure_ascii=True)}
"""
    return agents.json_from_prompt(LLMClient(), "Generate paper comparison table.", prompt)


def generate_literature_review(db: Session, paper_ids: list[str]) -> dict[str, Any]:
    papers = _load_papers(db, paper_ids)
    bundles = [_paper_bundle(paper) for paper in papers]
    prompt = f"""Generate a concise literature review synthesis from the selected papers.

Return valid JSON exactly in this shape:
{{
  "related_work_paragraph": "...",
  "research_gap": "...",
  "possible_future_research_direction": "...",
  "supporting_citations": [
    {{"paper": "paper title", "page_number": 1, "section_name": "Introduction", "note": "why cited"}}
  ]
}}

Use only the provided reports and snippets. Do not invent related work beyond the selected papers. Include page/section hints where available.

Selected papers:
{json.dumps(bundles, ensure_ascii=True)}
"""
    return agents.json_from_prompt(LLMClient(), "Generate literature review synthesis.", prompt)
