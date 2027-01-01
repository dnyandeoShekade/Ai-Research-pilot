from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.schemas.research import ResearchRequest, VerifyClaimRequest
from app.services.research_service import run_research
from app.services.verification_service import verify_claim
from app.utils.logger import logger

router = APIRouter(prefix="/api", tags=["Research"])


@router.post("/research")
async def research_endpoint(payload: ResearchRequest):
    try:
        result = await run_research(payload.question)
        return {"success": True, **result}
    except RuntimeError as exc:
        return JSONResponse(status_code=503, content={"success": False, "error": str(exc)})
    except Exception as exc:
        logger.error(f"Research endpoint error: {exc}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "An unexpected server error occurred."},
        )


@router.post("/verify-claim")
async def verify_claim_endpoint(payload: VerifyClaimRequest):
    try:
        result = await verify_claim(payload.claim, payload.sources)
        return {"success": True, "verification": result}
    except Exception as exc:
        logger.error(f"Verification error: {exc}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "Claim verification failed."},
        )
