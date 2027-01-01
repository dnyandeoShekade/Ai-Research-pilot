import re
from typing import TypedDict


class TextChunk(TypedDict):
    index: int
    page_number: int
    text: str


def chunk_text(
    text: str | None, chunk_size: int = 1000, overlap: int = 200
) -> list[TextChunk]:
    """Split text into overlapping sliding-window chunks while preserving page numbers."""
    if not text or not isinstance(text, str):
        return []

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("Overlap must be smaller than chunk size")

    chunks: list[TextChunk] = []
    page_pattern = re.compile(r"([\s\S]*?)--\s*(\d+)\s+of\s+\d+\s*--")
    last_index = 0

    def add_page_chunks(page_text: str, page_number: int) -> None:
        clean_text = re.sub(r"\s+", " ", page_text).strip()
        if not clean_text:
            return

        start = 0
        length = len(clean_text)
        while start < length:
            end = min(start + chunk_size, length)
            chunks.append(
                {
                    "index": len(chunks),
                    "page_number": page_number,
                    "text": clean_text[start:end],
                }
            )
            if end == length:
                break
            start = end - overlap

    for match in page_pattern.finditer(text):
        add_page_chunks(match.group(1), int(match.group(2)))
        last_index = match.end()

    if chunks and last_index < len(text):
        add_page_chunks(text[last_index:], chunks[-1]["page_number"] + 1)

    if not chunks:
        add_page_chunks(text, 1)

    return chunks
