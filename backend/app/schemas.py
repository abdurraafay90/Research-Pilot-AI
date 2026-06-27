from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class PaperListItem(BaseModel):
    id: str
    title: str | None = None
    file_name: str
    upload_time: datetime
    analysis_status: str

    class Config:
        from_attributes = True


class PaperUploadResponse(BaseModel):
    paper_id: str
    title: str | None = None
    abstract: str | None = None
    file_name: str
    page_count: int
    chunk_count: int
    analysis_status: str


class PaperDetail(BaseModel):
    id: str
    title: str | None = None
    authors: str | None = None
    abstract: str | None = None
    file_name: str
    upload_time: datetime
    analysis_status: str
    page_count: int
    chunk_count: int
    latest_report: dict[str, Any] | None = None


class Citation(BaseModel):
    page_number: int
    section_name: str | None = None
    chunk_index: int
    quote_snippet: str


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1)
    top_k: int = Field(default=5, ge=1, le=12)


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation]


class AnalyzeResponse(BaseModel):
    report: dict[str, Any]


class PaperSelectionRequest(BaseModel):
    paper_ids: list[str] = Field(..., min_length=2)


class CompareResponse(BaseModel):
    comparison: dict[str, Any]


class LiteratureReviewResponse(BaseModel):
    literature_review: dict[str, Any]
