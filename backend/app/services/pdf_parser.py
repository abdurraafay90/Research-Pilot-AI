import re
from dataclasses import dataclass
from pathlib import Path

import fitz


@dataclass
class ParsedPage:
    page_number: int
    text: str


@dataclass
class ParsedPDF:
    title: str | None
    abstract: str | None
    pages: list[ParsedPage]


def _clean_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _extract_title(first_page_text: str) -> str | None:
    lines = [line.strip() for line in first_page_text.splitlines() if line.strip()]
    ignored = {"abstract", "introduction", "keywords"}
    candidates = [line for line in lines[:12] if line.lower() not in ignored and len(line) > 8]
    if not candidates:
        return None
    return max(candidates[:5], key=len)[:512]


def _extract_abstract(all_text: str) -> str | None:
    match = re.search(
        r"(?is)\babstract\b\s*[:.-]?\s*(.*?)(?=\n\s*(?:1\s+)?introduction\b|\n\s*keywords\b|\n\s*index terms\b)",
        all_text,
    )
    if not match:
        return None
    abstract = _clean_text(match.group(1))
    return abstract[:4000] if abstract else None


def parse_pdf(path: Path) -> ParsedPDF:
    pages: list[ParsedPage] = []
    with fitz.open(path) as doc:
        for index, page in enumerate(doc, start=1):
            text = _clean_text(page.get_text("text"))
            pages.append(ParsedPage(page_number=index, text=text))

    first_page = pages[0].text if pages else ""
    all_text = "\n\n".join(page.text for page in pages)
    return ParsedPDF(title=_extract_title(first_page), abstract=_extract_abstract(all_text), pages=pages)
