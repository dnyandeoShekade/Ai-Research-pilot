import asyncio
import re

from app.services.ai_service import (
    ai_client,
    ask_gemini,
    ask_groq,
    ask_huggingface,
    groq_client,
    hf_client,
)
from app.services.verification_service import extract_report_claims, verify_claim
from app.utils.logger import logger
from app.utils.research_utils import (
    rank_sources_by_relevance,
    search_web,
    tvly,
    validate_citation_urls,
)


async def run_research(question: str) -> dict:
    if not any((ai_client, groq_client, hf_client)):
        raise RuntimeError("No AI provider is configured. Check your backend .env file.")

    claim_to_verify = re.sub(
        r"^(please\s+)?(verify|fact-check|check)\s+(the\s+claim\s+that\s+)?",
        "",
        question,
        flags=re.IGNORECASE,
    )
    claim_to_verify = re.sub(r"[?]+$", "", claim_to_verify).strip()

    sources: list[dict] = []
    if tvly is not None:
        try:
            res_list, ver_list = await asyncio.gather(
                search_web(question),
                search_web(f"{claim_to_verify} official source history facts"),
            )
            unique: dict[str, dict] = {}
            for src in [*res_list, *ver_list]:
                url = src.get("url")
                if url and src.get("content") and url not in unique:
                    unique[url] = src
            sources = list(unique.values())
        except Exception as exc:
            logger.error(f"Tavily search failed: {exc}")

    answer: str | None = None
    provider: str | None = None

    for name, configured, ask_fn in (
        ("gemini", ai_client, ask_gemini),
        ("groq", groq_client, ask_groq),
        ("huggingface", hf_client, ask_huggingface),
    ):
        if configured is None:
            continue
        try:
            answer = await ask_fn(question, sources)
            if answer:
                provider = name
                break
        except Exception as exc:
            logger.error(f"{name} request failed: {exc}")

    if not answer:
        raise RuntimeError(
            "The AI providers could not generate an answer. Please try again later."
        )

    validated_answer = validate_citation_urls(answer, sources)

    claim_checks: list[dict] = []
    try:
        report_claims = await extract_report_claims(validated_answer)

        async def check_one(c: str) -> dict:
            relevant = rank_sources_by_relevance(c, sources)[:5]
            return await verify_claim(c, relevant)

        if report_claims:
            claim_checks = list(await asyncio.gather(*(check_one(c) for c in report_claims)))
    except Exception as exc:
        logger.error(f"Report claim verification failed: {exc}")

    return {
        "answer": validated_answer,
        "provider": provider,
        "sources": sources,
        "claimChecks": claim_checks,
    }
