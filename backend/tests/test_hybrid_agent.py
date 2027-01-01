import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.services import agent_service
from app.utils.retrieval_service import hybrid_rank
from scripts.eval_rag import metrics


def test_hybrid_and_metrics():
    rows = [
        dict(text="data", score=0.9, chunkIndex=0, pageNumber=1),
        dict(text="data RT-901", score=0.7, chunkIndex=1, pageNumber=2),
    ]
    assert hybrid_rank("RT-901", rows, 1)[0]["pageNumber"] == 2
    assert hybrid_rank("absent", rows, 1)[0]["pageNumber"] == 1
    assert hybrid_rank("RT-901", rows, 1, False)[0]["pageNumber"] == 1
    assert metrics(rows, {2, 3}) == (0.5, 0.5)
    assert metrics([], {2}) == (0, 0)


@pytest.mark.asyncio
@pytest.mark.parametrize("selected", [False, True])
async def test_agent_document_scope(monkeypatch, selected):
    ns = SimpleNamespace
    doc = str(uuid.uuid4()) if selected else None
    call = ns(name="document_search", args={"query": "attention", "documentId": str(uuid.uuid4())})

    def response(fn):
        return ns(candidates=[ns(content=ns(parts=[ns(function_call=fn)]))], text="Test answer")

    model = AsyncMock(side_effect=[response(call), response(None)])
    search = AsyncMock(return_value={"results": []})
    monkeypatch.setattr(agent_service, "document_search_tool", search)
    monkeypatch.setattr(agent_service, "ai_client", ns(aio=ns(models=ns(generate_content=model))))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.post("/api/agent", json={"question": "Summarize", "documentId": doc})
    assert r.status_code == 200
    assert r.json()["toolsUsed"] == ["document_search"]
    if selected:
        assert search.await_args.kwargs["document_id"] == doc
    else:
        search.assert_not_awaited()
