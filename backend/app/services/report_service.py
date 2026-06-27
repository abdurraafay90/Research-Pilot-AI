import json
from typing import Any

from sqlalchemy.orm import Session

from app import models
from app.services import agents
from app.services.llm import LLMClient
from app.services.vector_store import get_chunks_by_sections, retrieve_chunks


def _ensure_context(paper_id: str, section_terms: list[str], query: str, limit: int = 8) -> list[dict[str, Any]]:
    chunks = get_chunks_by_sections(paper_id, section_terms, limit=limit)
    if len(chunks) < 2:
        chunks.extend(retrieve_chunks(paper_id, query, top_k=limit))
    seen: set[int] = set()
    unique: list[dict[str, Any]] = []
    for chunk in chunks:
        index = int(chunk["metadata"].get("chunk_index", -1))
        if index not in seen:
            unique.append(chunk)
            seen.add(index)
    return unique[:limit]


def _source_hints(chunks: list[dict[str, Any]], limit: int = 4) -> list[dict[str, Any]]:
    hints: list[dict[str, Any]] = []
    seen: set[int] = set()
    for chunk in chunks:
        meta = chunk["metadata"]
        index = int(meta.get("chunk_index", -1))
        if index in seen:
            continue
        seen.add(index)
        hints.append(
            {
                "page_number": int(meta.get("page_number", 0)),
                "section_name": str(meta.get("section_name", "Unknown")),
                "chunk_index": index,
            }
        )
        if len(hints) >= limit:
            break
    return hints


def _attach_source_hints(
    report: dict[str, Any],
    abstract_context: list[dict[str, Any]],
    method_context: list[dict[str, Any]],
    experiment_context: list[dict[str, Any]],
    limitation_context: list[dict[str, Any]],
    related_context: list[dict[str, Any]],
) -> None:
    report["source_hints"] = {
        "summary": _source_hints(abstract_context),
        "problem_statement": _source_hints(abstract_context),
        "methodology": _source_hints(method_context),
        "experiments": _source_hints(experiment_context),
        "main_results": _source_hints(experiment_context),
        "limitations": _source_hints(limitation_context),
        "future_work": _source_hints(limitation_context),
        "related_work": _source_hints(related_context),
    }


def _quality_check_and_repair(
    paper_id: str,
    llm: LLMClient,
    report: dict[str, Any],
    context: list[dict[str, Any]],
) -> dict[str, Any]:
    try:
        quality = agents.quality_checker_agent(llm, report, context)
        vague_sections = quality.get("vague_sections", [])
        weak_fields: list[str] = []
        repair_context: list[dict[str, Any]] = []
        for section in vague_sections:
            if not isinstance(section, dict):
                continue
            field = str(section.get("field", ""))
            query = str(section.get("retrieval_query") or field)
            if field in agents.REPORT_FIELDS and field not in weak_fields:
                weak_fields.append(field)
                repair_context.extend(retrieve_chunks(paper_id, query, top_k=6))

        if weak_fields:
            seen: set[int] = set()
            unique_context: list[dict[str, Any]] = []
            for chunk in repair_context + context:
                index = int(chunk["metadata"].get("chunk_index", -1))
                if index not in seen:
                    unique_context.append(chunk)
                    seen.add(index)
            regenerated = agents.regenerate_sections_agent(llm, report, weak_fields, unique_context[:12])
            report.update(regenerated)
            quality["regeneration_applied"] = list(regenerated.keys())
        else:
            quality["regeneration_applied"] = []

        report["quality_assessment"] = quality
    except Exception as exc:
        report["quality_assessment"] = {
            "specificity_score_out_of_10": 0,
            "vague_sections": [],
            "overall_feedback": f"Quality checker failed: {exc}",
            "regeneration_applied": [],
        }
    return report


def generate_report(db: Session, paper: models.Paper) -> dict[str, Any]:
    paper.analysis_status = "analyzing"
    db.commit()

    llm = LLMClient()
    abstract_context = _ensure_context(paper.id, ["abstract", "introduction"], "abstract introduction contribution problem")
    method_context = _ensure_context(
        paper.id,
        ["method", "methodology", "approach", "system design", "proposed method"],
        "methodology proposed method architecture algorithm",
    )
    experiment_context = _ensure_context(
        paper.id,
        ["experiment", "evaluation", "result"],
        "experiments datasets metrics results baseline",
    )
    limitation_context = _ensure_context(
        paper.id,
        ["discussion", "limitation", "conclusion"],
        "limitations future work conclusion",
    )
    related_context = _ensure_context(
        paper.id,
        ["related work", "background", "references"],
        "references related work prior work",
    )
    all_context = abstract_context + method_context + experiment_context + limitation_context + related_context

    draft = agents.DEFAULT_REPORT.copy()
    for agent_call, context in [
        (agents.metadata_agent, abstract_context),
        (agents.summary_agent, abstract_context),
        (agents.methodology_agent, method_context),
        (agents.experiment_agent, experiment_context),
        (agents.limitation_agent, limitation_context),
        (agents.related_work_agent, related_context),
        (agents.relevance_agent, all_context[:10]),
    ]:
        draft.update(agent_call(llm, context))

    if paper.title and draft.get("title") == "Not clearly specified in the paper.":
        draft["title"] = paper.title

    report = agents.critic_agent(llm, draft, all_context)
    _attach_source_hints(report, abstract_context, method_context, experiment_context, limitation_context, related_context)
    report = _quality_check_and_repair(paper.id, llm, report, all_context)
    if report.get("title") and report["title"] != "Not clearly specified in the paper.":
        paper.title = str(report["title"])[:512]
    if report.get("authors") and report["authors"] != "Not clearly specified in the paper.":
        paper.authors = json.dumps(report["authors"]) if isinstance(report["authors"], list) else str(report["authors"])
    saved = models.Report(paper_id=paper.id, report_json=json.dumps(report, ensure_ascii=False))
    db.add(saved)
    paper.analysis_status = "analyzed"
    db.commit()
    db.refresh(saved)
    return report
