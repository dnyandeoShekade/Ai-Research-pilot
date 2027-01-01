from datetime import datetime, timezone

from fastapi import APIRouter

from app.config import settings
from app.middleware.request_logger import metrics
from app.services.ai_service import ai_client, groq_client, hf_client
from app.utils.research_utils import tvly

router = APIRouter()


@router.get("/healthz")
async def healthz():
    return {
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/api/health")
async def api_health():
    return {
        "success": True,
        "message": "PaperTrail FastAPI backend is running",
        "services": {
            "gemini": bool(ai_client),
            "groq": bool(groq_client),
            "huggingface": bool(hf_client),
            "tavily": bool(tvly),
        },
    }


@router.get("/api/models")
async def api_models():
    return {
        "success": True,
        "models": [
            {
                "provider": "Gemini",
                "model": settings.gemini_model,
                "configured": bool(ai_client),
            },
            {
                "provider": "Groq",
                "model": "openai/gpt-oss-20b",
                "configured": bool(groq_client),
            },
            {
                "provider": "Hugging Face",
                "model": settings.hf_model,
                "configured": bool(hf_client),
            },
        ],
    }


@router.get("/api/metrics")
async def api_metrics():
    return {
        "success": True,
        "metrics": {
            "totalRequests": metrics.total_requests,
            "agentQueries": metrics.agent_queries,
            "documentUploads": metrics.document_uploads,
            "errors": metrics.errors,
            "averageLatencyMs": metrics.get_average_latency(),
        },
    }
