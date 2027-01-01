import uuid

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.utils.retrieval_service import retrieve_relevant_chunks


async def document_search_tool(
    db: AsyncSession,
    query: str,
    document_id: str | None = None,
    limit: int = 4,
) -> dict:
    """Semantic vector search inside uploaded PDF research papers via pgvector."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("A search query is required for document search.")

    target_doc_id = document_id
    if not target_doc_id:
        latest_stmt = select(Document.id).order_by(desc(Document.created_at)).limit(1)
        latest_id = (await db.execute(latest_stmt)).scalar_one_or_none()
        if latest_id is None:
            return {
                "found": False,
                "message": "No documents have been uploaded yet. Please upload a research PDF first.",
                "results": [],
            }
        target_doc_id = str(latest_id)

    chunks = await retrieve_relevant_chunks(
        db=db,
        question=query.strip(),
        document_id=uuid.UUID(str(target_doc_id)),
        limit=limit,
    )

    if not chunks:
        return {
            "found": False,
            "documentId": str(target_doc_id),
            "message": f'No chunks matching "{query}" were found with sufficient similarity in the document.',
            "results": [],
        }

    return {
        "found": True,
        "documentId": str(target_doc_id),
        "filename": chunks[0]["filename"],
        "results": [
            {
                "pageNumber": c["pageNumber"],
                "chunkIndex": c["chunkIndex"],
                "similarityScore": round(c["score"], 4),
                "textExcerpt": c["text"],
            }
            for c in chunks
        ],
    }
