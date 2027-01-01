import pytest
from fastapi import HTTPException

from app.middleware.rate_limiter import SlidingWindowRateLimiter
from app.schemas.agent import AgentRequest
from app.tools.document_search_tool import document_search_tool
from app.tools.web_search_tool import web_search_tool
from app.utils.research_utils import clean_research_answer, validate_citation_urls
from app.utils.retrieval_service import cosine_similarity
from app.utils.text_chunker import chunk_text


def test_cosine_similarity_identical():
    assert cosine_similarity([1, 0, 0], [1, 0, 0]) == pytest.approx(1.0, abs=1e-4)


def test_cosine_similarity_orthogonal():
    assert cosine_similarity([1, 0, 0], [0, 1, 0]) == 0.0


def test_cosine_similarity_edge_cases():
    assert cosine_similarity([], []) == 0.0
    assert cosine_similarity([1, 2], [1, 2, 3]) == 0.0
    assert cosine_similarity(None, [1.0]) == 0.0


def test_chunk_text_with_overlap():
    chunks = chunk_text("A" * 500, chunk_size=200, overlap=50)
    assert len(chunks) > 1
    assert chunks[0]["page_number"] == 1
    assert chunks[0]["index"] == 0


def test_chunk_text_invalid_overlap():
    with pytest.raises(ValueError, match="Overlap must be smaller than chunk size"):
        chunk_text("test", chunk_size=100, overlap=100)


def test_chunk_text_empty():
    assert chunk_text("") == []
    assert chunk_text(None) == []


def test_rate_limiter_blocks_over_limit():
    limiter = SlidingWindowRateLimiter(window_seconds=10, max_requests=2)
    limiter.check("127.0.0.1")
    limiter.check("127.0.0.1")
    with pytest.raises(HTTPException) as exc_info:
        limiter.check("127.0.0.1")
    assert exc_info.value.status_code == 429


def test_agent_request_validation():
    with pytest.raises(ValueError):
        AgentRequest(question="   ")

    with pytest.raises(ValueError):
        AgentRequest(question="What is RAG?", documentId="invalid-id")

    req = AgentRequest(
        question="  What is RAG?  ",
        documentId="550e8400-e29b-41d4-a716-446655440000",
    )
    assert req.question == "What is RAG?"
    assert req.documentId == "550e8400-e29b-41d4-a716-446655440000"


def test_citation_validation():
    sources = [{"title": "Example", "url": "https://example.com/article"}]
    raw = "See [Example](https://example.com/article) and [Fake](https://fake.invalid/x)."
    validated = validate_citation_urls(raw, sources)
    assert "[Example](https://example.com/article)" in validated
    assert "https://fake.invalid/x" not in validated


def test_clean_research_answer():
    assert clean_research_answer("Hello\\nWorld\\!") == "Hello\\nWorld!"


def test_tools_are_callable():
    assert callable(document_search_tool)
    assert callable(web_search_tool)
