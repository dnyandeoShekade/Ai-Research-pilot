import math
import re
import uuid
from collections import Counter

import numpy as np
from pgvector.sqlalchemy import Vector
from sqlalchemy import select, type_coerce
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.document import Document, DocumentChunk
from app.utils.embedding_service import generate_embedding
from app.utils.logger import logger


def cosine_similarity(vector_a: list[float] | None, vector_b: list[float] | None) -> float:
    """Compute cosine similarity between two numeric vectors."""
    if not vector_a or not vector_b or len(vector_a) != len(vector_b):
        return 0.0

    a = np.asarray(vector_a, dtype=np.float32)
    b = np.asarray(vector_b, dtype=np.float32)
    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0

    return float(np.dot(a, b) / (norm_a * norm_b))


def hybrid_rank(question, rows, limit, hybrid=True):
    """Fuse cosine and BM25 rankings over similarity-qualified candidates."""
    rows = sorted(rows, key=lambda x: (-x["score"], x["chunkIndex"]))
    if not hybrid or len(rows) < 2:
        return rows[:limit]

    def tokenize(text):
        return re.findall(r"[\w]+(?:[-.][\w]+)*", text.casefold())

    counts = [Counter(tokenize(row["text"])) for row in rows]
    n = len(rows)
    lengths = [sum(c.values()) for c in counts]
    avg = sum(lengths) / n or 1
    terms = set(tokenize(question))
    df = Counter(t for c in counts for t in c.keys() & terms)
    idf = {t: math.log1p((n - num + 0.5) / (num + 0.5)) for t, num in df.items()}
    bm25 = []
    for c, size in zip(counts, lengths):
        norm = 1.5 * (0.25 + 0.75 * size / avg)
        bm25.append(sum(idf[t] * c[t] * 2.5 / (c[t] + norm) for t in c.keys() & terms))
    fused = [1 / (61 + i) for i in range(n)]
    for rank, i in enumerate(sorted(range(n), key=lambda i: -bm25[i])):
        if bm25[i] > 0:
            fused[i] += 1 / (61 + rank)
    return [rows[i] for i in sorted(range(n), key=lambda i: -fused[i])[:limit]]


async def retrieve_relevant_chunks(
    db: AsyncSession,
    question: str,
    document_id: str | uuid.UUID,
    limit: int = 4,
    *,
    hybrid: bool = True,
) -> list[dict]:
    """Retrieve within one PDF and optionally rerank the vector shortlist with BM25."""
    if not document_id:
        raise ValueError("Please upload and select a PDF first.")

    doc_uuid = document_id if isinstance(document_id, uuid.UUID) else uuid.UUID(str(document_id))

    doc_result = await db.execute(select(Document).where(Document.id == doc_uuid))
    document = doc_result.scalar_one_or_none()
    if document is None:
        raise LookupError("Selected PDF was not found.")

    query_embedding = await generate_embedding(question, input_type="search_query")
    min_similarity = settings.rag_min_similarity
    dialect_name = db.bind.dialect.name if db.bind is not None else "sqlite"

    if limit < 1:
        raise ValueError("limit must be positive")
    pool = max(limit, 40)
    results = []
    if dialect_name == "postgresql":
        # pgvector cosine_distance = 1 - cosine_similarity
        distance_expr = type_coerce(DocumentChunk.embedding, Vector(1024)).cosine_distance(
            query_embedding
        )
        similarity_expr = (1 - distance_expr).label("similarity")

        stmt = (
            select(DocumentChunk, similarity_expr)
            .where(DocumentChunk.document_id == doc_uuid)
            .order_by(distance_expr.asc())
            .limit(pool)
        )

        rows = (await db.execute(stmt)).all()
        for chunk, similarity in rows:
            score = float(similarity)
            if score >= min_similarity:
                results.append(
                    {
                        "filename": document.filename,
                        "documentId": str(document.id),
                        "chunkIndex": chunk.chunk_index,
                        "pageNumber": chunk.page_number,
                        "text": chunk.text,
                        "score": score,
                    }
                )
    else:
        # Local SQLite fallback: compute exact cosine similarity in NumPy
        stmt = select(DocumentChunk).where(DocumentChunk.document_id == doc_uuid)
        chunks = (await db.execute(stmt)).scalars().all()
        scored = [(chunk, cosine_similarity(query_embedding, chunk.embedding)) for chunk in chunks]
        scored.sort(key=lambda item: item[1], reverse=True)
        for chunk, score in scored[:pool]:
            if score >= min_similarity:
                results.append(
                    {
                        "filename": document.filename,
                        "documentId": str(document.id),
                        "chunkIndex": chunk.chunk_index,
                        "pageNumber": chunk.page_number,
                        "text": chunk.text,
                        "score": float(score),
                    }
                )

    results = hybrid_rank(question, results, limit, hybrid)
    logger.info(
        "Vector retrieval completed",
        extra={
            "meta": {
                "dialect": dialect_name,
                "document_id": str(doc_uuid),
                "min_similarity": min_similarity,
                "matched_chunks": len(results),
            }
        },
    )
    return results
