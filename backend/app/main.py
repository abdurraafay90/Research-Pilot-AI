import json
import shutil
import uuid
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app import models, schemas
from app.config import get_settings
from app.database import get_db, init_db
from app.services.chat_service import answer_question
from app.services.chunker import chunk_pages
from app.services.pdf_parser import parse_pdf
from app.services.report_service import generate_report
from app.services.synthesis_service import compare_papers, generate_literature_review
from app.services.vector_store import delete_paper_chunks, store_chunks


settings = get_settings()
app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/papers/upload", response_model=schemas.PaperUploadResponse)
async def upload_paper(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    paper_id = uuid.uuid4().hex
    safe_name = Path(file.filename).name
    destination = settings.storage_dir / f"{paper_id}_{safe_name}"

    try:
        with destination.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        parsed = parse_pdf(destination)
        chunks = chunk_pages(parsed.pages)
        if not chunks:
            raise HTTPException(status_code=400, detail="No extractable text was found in the PDF.")
        store_chunks(paper_id, chunks)

        paper = models.Paper(
            id=paper_id,
            title=parsed.title,
            abstract=parsed.abstract,
            file_name=safe_name,
            file_path=str(destination),
            page_count=len(parsed.pages),
            chunk_count=len(chunks),
            analysis_status="uploaded",
        )
        db.add(paper)
        db.commit()
        return schemas.PaperUploadResponse(
            paper_id=paper.id,
            title=paper.title,
            abstract=paper.abstract,
            file_name=paper.file_name,
            page_count=paper.page_count,
            chunk_count=paper.chunk_count,
            analysis_status=paper.analysis_status,
        )
    except HTTPException:
        if destination.exists():
            destination.unlink(missing_ok=True)
        delete_paper_chunks(paper_id)
        raise
    except Exception as exc:
        if destination.exists():
            destination.unlink(missing_ok=True)
        delete_paper_chunks(paper_id)
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {exc}") from exc


@app.post("/api/papers/{paper_id}/analyze", response_model=schemas.AnalyzeResponse)
def analyze_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.get(models.Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    try:
        report = generate_report(db, paper)
        return {"report": report}
    except Exception as exc:
        paper.analysis_status = "error"
        db.commit()
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}") from exc


@app.get("/api/papers", response_model=list[schemas.PaperListItem])
def list_papers(db: Session = Depends(get_db)):
    return db.query(models.Paper).order_by(models.Paper.upload_time.desc()).all()


@app.post("/api/papers/compare", response_model=schemas.CompareResponse)
def compare_uploaded_papers(request: schemas.PaperSelectionRequest, db: Session = Depends(get_db)):
    try:
        return {"comparison": compare_papers(db, request.paper_ids)}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {exc}") from exc


@app.post("/api/papers/literature-review", response_model=schemas.LiteratureReviewResponse)
def literature_review(request: schemas.PaperSelectionRequest, db: Session = Depends(get_db)):
    try:
        return {"literature_review": generate_literature_review(db, request.paper_ids)}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Literature review failed: {exc}") from exc


@app.get("/api/papers/{paper_id}", response_model=schemas.PaperDetail)
def get_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.get(models.Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    latest_report = paper.reports[0] if paper.reports else None
    return schemas.PaperDetail(
        id=paper.id,
        title=paper.title,
        authors=paper.authors,
        abstract=paper.abstract,
        file_name=paper.file_name,
        upload_time=paper.upload_time,
        analysis_status=paper.analysis_status,
        page_count=paper.page_count,
        chunk_count=paper.chunk_count,
        latest_report=json.loads(latest_report.report_json) if latest_report else None,
    )


@app.post("/api/papers/{paper_id}/chat", response_model=schemas.ChatResponse)
def chat_with_paper(paper_id: str, request: schemas.ChatRequest, db: Session = Depends(get_db)):
    paper = db.get(models.Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")
    try:
        return answer_question(paper_id, request.question, request.top_k)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Chat failed: {exc}") from exc


@app.delete("/api/papers/{paper_id}")
def delete_paper(paper_id: str, db: Session = Depends(get_db)):
    paper = db.get(models.Paper, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found.")

    file_path = Path(paper.file_path)
    delete_paper_chunks(paper_id)
    if file_path.exists():
        file_path.unlink(missing_ok=True)
    db.delete(paper)
    db.commit()
    return {"deleted": True, "paper_id": paper_id}
