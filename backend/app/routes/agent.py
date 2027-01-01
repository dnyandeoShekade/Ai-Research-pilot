from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.middleware.rate_limiter import enforce_agent_rate_limit
from app.schemas.agent import AgentRequest
from app.services.agent_service import run_agent
from app.utils.logger import logger

router = APIRouter(prefix="/api/agent", tags=["Agent"])


@router.post("", dependencies=[Depends(enforce_agent_rate_limit)])
async def agent_endpoint(
    payload: AgentRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        result = await run_agent(
            question=payload.question,
            db=db,
            document_id=payload.documentId,
        )
        return {"success": True, **result}
    except RuntimeError as exc:
        status = 503 if "not configured" in str(exc).lower() else 500
        return JSONResponse(
            status_code=status,
            content={"success": False, "message": "Gemini not configured." if status == 503 else "Agent request failed."},
        )
    except Exception as exc:
        logger.error(f"Agent error: {exc}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "message": "Agent request failed"},
        )
