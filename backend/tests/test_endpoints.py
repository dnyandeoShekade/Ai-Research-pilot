import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_healthz():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/healthz")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "timestamp" in data


@pytest.mark.asyncio
async def test_api_health():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "services" in data


@pytest.mark.asyncio
async def test_api_models():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/models")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert isinstance(data["models"], list)
    assert len(data["models"]) >= 3


@pytest.mark.asyncio
async def test_api_metrics():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/metrics")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["metrics"]["totalRequests"] >= 1


@pytest.mark.asyncio
async def test_agent_rejects_empty_question():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post("/api/agent", json={})
    assert res.status_code == 400
    assert res.json()["success"] is False


@pytest.mark.asyncio
async def test_agent_rejects_invalid_uuid():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post(
            "/api/agent",
            json={"question": "Summarize this paper", "documentId": "not-a-uuid"},
        )
    assert res.status_code == 400
    data = res.json()
    assert data["success"] is False
    assert "UUID" in data["error"]


@pytest.mark.asyncio
async def test_documents_ask_rejects_invalid_uuid():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post(
            "/api/documents/ask",
            json={"question": "What is this paper about?", "documentId": "invalid_id"},
        )
    assert res.status_code == 400
    assert res.json()["success"] is False


@pytest.mark.asyncio
async def test_sqlite_rag_retrieval_and_ask(monkeypatch):
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

    from app.db import Base, get_db
    from app.models.document import Document, DocumentChunk
    from app.routes import documents as doc_routes
    from app.utils import retrieval_service

    test_engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    TestSession = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with TestSession() as session:
            yield session

    async def fake_embedding(text: str, input_type: str = "search_query"):
        if "attention" in text.lower():
            return [1.0, 0.0, 0.0]
        return [0.0, 1.0, 0.0]

    async def fake_ask_document_ai(question: str, context: str):
        return {"answer": f"Grounded answer based on: {context[:40]}", "provider": "mock-gemini"}

    monkeypatch.setattr(retrieval_service, "generate_embedding", fake_embedding)
    monkeypatch.setattr(doc_routes, "ask_document_ai", fake_ask_document_ai)
    app.dependency_overrides[get_db] = override_get_db

    try:
        async with TestSession() as session:
            doc = Document(filename="attention.pdf", pages=1, characters=100, total_chunks=2)
            doc.chunks = [
                DocumentChunk(
                    chunk_index=0,
                    text="Self-attention relates different positions of a single sequence.",
                    page_number=1,
                    embedding=[1.0, 0.0, 0.0],
                ),
                DocumentChunk(
                    chunk_index=1,
                    text="Unrelated cooking recipe section.",
                    page_number=1,
                    embedding=[0.0, 1.0, 0.0],
                ),
            ]
            session.add(doc)
            await session.commit()
            await session.refresh(doc)
            doc_id = str(doc.id)

        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                "/api/documents/ask",
                json={"question": "How does attention work?", "documentId": doc_id},
            )

        assert res.status_code == 200
        data = res.json()
        assert data["success"] is True
        assert data["provider"] == "mock-gemini"
        assert len(data["chunksUsed"]) == 1
        assert data["chunksUsed"][0]["chunkIndex"] == 0
        assert data["sources"] == data["chunksUsed"]
    finally:
        app.dependency_overrides.clear()
        await test_engine.dispose()
