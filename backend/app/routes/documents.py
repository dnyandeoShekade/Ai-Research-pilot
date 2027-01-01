import asyncio
import io

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import JSONResponse
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models.document import Document, DocumentChunk
from app.schemas.document import DocumentAskRequest
from app.services.ai_service import ask_document_ai
from app.utils.embedding_service import generate_embedding
from app.utils.logger import logger
from app.utils.retrieval_service import retrieve_relevant_chunks
from app.utils.text_chunker import chunk_text

router = APIRouter(prefix="/api/documents", tags=["Documents"])

MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB


@router.post("/upload")
async def upload_pdf(
    pdf: UploadFile | None = File(default=None),
    db: AsyncSession = Depends(get_db),
):
    if pdf is None:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "Please upload a PDF file"},
        )

    if pdf.content_type != "application/pdf":
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "Only PDF files are allowed"},
        )

    file_bytes = await pdf.read()
    if len(file_bytes) > MAX_PDF_BYTES:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "PDF exceeds 10 MB size limit"},
        )

    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        total_pages = len(reader.pages)
        page_texts = []
        for idx, page in enumerate(reader.pages, start=1):
            extracted = (page.extract_text() or "").strip()
            if extracted:
                page_texts.append(f"{extracted}\n-- {idx} of {total_pages} --")

        full_text = "\n".join(page_texts).strip()
        if not full_text:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "message": "No text found. This PDF may be scanned.",
                },
            )

        chunks = chunk_text(full_text)
        if not chunks:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "message": "No usable text chunks were generated from this PDF.",
                },
            )

        # Generate embeddings concurrently
        embeddings = await asyncio.gather(
            *(generate_embedding(c["text"], input_type="search_document") for c in chunks)
        )

        doc = Document(
            filename=pdf.filename or "document.pdf",
            pages=total_pages,
            characters=len(full_text),
            total_chunks=len(chunks),
        )
        doc.chunks = [
            DocumentChunk(
                chunk_index=c["index"],
                text=c["text"],
                page_number=c["page_number"],
                embedding=emb,
            )
            for c, emb in zip(chunks, embeddings)
        ]

        db.add(doc)
        await db.commit()
        await db.refresh(doc)

        logger.info("Document saved to database", extra={"meta": {"document_id": str(doc.id)}})

        return {
            "success": True,
            "message": "PDF processed and saved successfully",
            "documentId": str(doc.id),
            "filename": doc.filename,
            "pages": doc.pages,
            "characters": doc.characters,
            "totalChunks": doc.total_chunks,
        }
    except Exception as exc:
        await db.rollback()
        logger.error(f"PDF processing error: {exc}")
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "message": "Failed to process PDF",
                "error": str(exc),
            },
        )


@router.post("/ask")
async def ask_document(
    payload: DocumentAskRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        chunks = await retrieve_relevant_chunks(
            db=db,
            question=payload.question,
            document_id=payload.documentId,
            limit=4,
        )

        if not chunks:
            return {
                "success": True,
                "question": payload.question,
                "answer": (
                    "I couldn't find sufficiently relevant information in this document "
                    "to answer your question. Try asking about a topic covered in the PDF."
                ),
                "provider": "retrieval",
                "sources": [],
                "chunksUsed": [],
            }

        context = "\n\n".join(
            f"[Source {i + 1}: {c['filename']}, chunk {c['chunkIndex']}]\n{c['text']}"
            for i, c in enumerate(chunks)
        )

        result = await ask_document_ai(payload.question, context)

        formatted_sources = [
            {
                "filename": c["filename"],
                "chunkIndex": c["chunkIndex"],
                "pageNumber": c["pageNumber"],
                "similarity": round(c["score"], 4),
                "text": c["text"],
            }
            for c in chunks
        ]

        return {
            "success": True,
            "question": payload.question,
            "answer": result["answer"],
            "provider": result["provider"],
            "sources": formatted_sources,
            "chunksUsed": formatted_sources,
        }
    except LookupError as exc:
        return JSONResponse(status_code=404, content={"success": False, "error": str(exc)})
    except Exception as exc:
        logger.error(f"Document Q&A error: {exc}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "Failed to answer the document question."},
        )
