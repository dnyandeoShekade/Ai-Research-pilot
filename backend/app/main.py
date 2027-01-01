from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.db import close_db, init_db
from app.middleware.request_logger import RequestLoggerMiddleware
from app.routes import agent, documents, health, research
from app.utils.logger import logger


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await init_db()
    except Exception as exc:
        logger.warning(f"Database initialization skipped or failed at startup: {exc}")
    yield
    await close_db()


app = FastAPI(
    title="PaperTrail API",
    description="AI Research & RAG Agent Backend powered by FastAPI, SQLite/PostgreSQL, and Vector Search",
    version="2.0.0",
    lifespan=lifespan,
)

# Request telemetry & structured logging
app.add_middleware(RequestLoggerMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    first_err = exc.errors()[0] if exc.errors() else {}
    msg = first_err.get("msg", "Invalid request body.")
    # Strip Pydantic's "Value error, " prefix for clean API error messages
    if msg.startswith("Value error, "):
        msg = msg[len("Value error, "):]
    return JSONResponse(
        status_code=400,
        content={"success": False, "error": msg},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict):
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "error": str(exc.detail)},
    )


# Routers
app.include_router(health.router)
app.include_router(documents.router)
app.include_router(research.router)
app.include_router(agent.router)
