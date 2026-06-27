import re
from dataclasses import dataclass

from app.services.pdf_parser import ParsedPage


SECTION_HEADINGS = [
    "Abstract",
    "Introduction",
    "Related Work",
    "Background",
    "Methodology",
    "Method",
    "Approach",
    "Proposed Method",
    "System Design",
    "Experiments",
    "Evaluation",
    "Results",
    "Discussion",
    "Limitations",
    "Conclusion",
    "References",
]

SECTION_RE = re.compile(
    r"^\s*(?:\d+(?:\.\d+)*\.?\s+)?("
    + "|".join(re.escape(section) for section in sorted(SECTION_HEADINGS, key=len, reverse=True))
    + r")\s*$",
    re.IGNORECASE,
)


@dataclass
class PaperChunk:
    text: str
    page_number: int
    section_name: str
    chunk_index: int


def _detect_sections(page_text: str, current_section: str) -> list[tuple[str, str]]:
    sections: list[tuple[str, list[str]]] = [(current_section, [])]
    for raw_line in page_text.splitlines():
        line = raw_line.strip()
        heading_match = SECTION_RE.match(line)
        if heading_match:
            section = heading_match.group(1).title()
            sections.append((section, []))
            current_section = section
            continue
        sections[-1][1].append(raw_line)
    return [(section, "\n".join(lines).strip()) for section, lines in sections if "\n".join(lines).strip()]


def _split_text(text: str, max_chars: int = 4200, overlap: int = 500) -> list[str]:
    if len(text) <= max_chars:
        return [text]

    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + max_chars, len(text))
        if end < len(text):
            paragraph_break = text.rfind("\n\n", start, end)
            sentence_break = text.rfind(". ", start, end)
            split_at = max(paragraph_break, sentence_break)
            if split_at > start + max_chars // 2:
                end = split_at + 1
        chunks.append(text[start:end].strip())
        if end >= len(text):
            break
        start = max(0, end - overlap)
    return [chunk for chunk in chunks if chunk]


def chunk_pages(pages: list[ParsedPage]) -> list[PaperChunk]:
    chunks: list[PaperChunk] = []
    current_section = "Unknown"

    for page in pages:
        page_sections = _detect_sections(page.text, current_section)
        if page_sections:
            current_section = page_sections[-1][0]
        else:
            page_sections = [(current_section, page.text)]

        for section_name, section_text in page_sections:
            for piece in _split_text(section_text):
                chunks.append(
                    PaperChunk(
                        text=piece,
                        page_number=page.page_number,
                        section_name=section_name or "Unknown",
                        chunk_index=len(chunks),
                    )
                )

    return chunks
