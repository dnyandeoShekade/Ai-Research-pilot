import json
import re

from app.config import settings
from app.services.ai_service import (
    ai_client,
    ask_gemini,
    ask_groq,
    ask_huggingface,
    groq_client,
    hf_client,
)
from app.utils.logger import logger

MAX_REPORT_CLAIMS = 5


def parse_claims(raw: str | None) -> list[str]:
    cleaned = re.sub(r"^```(?:json)?\s*", "", str(raw or ""), flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()
    parsed = json.loads(cleaned)
    claims = parsed if isinstance(parsed, list) else parsed.get("claims")

    if not isinstance(claims, list):
        raise ValueError("The claim extractor returned an invalid response.")

    seen: set[str] = set()
    result: list[str] = []
    for claim in claims:
        if isinstance(claim, str):
            text = claim.strip()
            if 20 <= len(text) <= 500 and text not in seen:
                seen.add(text)
                result.append(text)
                if len(result) >= MAX_REPORT_CLAIMS:
                    break
    return result


async def extract_report_claims(report: str) -> list[str]:
    prompt = (
        f"Extract up to {MAX_REPORT_CLAIMS} specific, checkable factual claims from this research report. "
        "Ignore recommendations, opinions, headings, and unsupported general advice. "
        "Preserve dates, quantities, and named entities. Return only JSON as {\"claims\":[\"...\"]}. "
        "If there are no factual claims, return {\"claims\":[]}.\n\n"
        f"REPORT:\n{report[:12000]}"
    )

    if ai_client is not None:
        try:
            response = await ai_client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
            return parse_claims(response.text)
        except Exception as exc:
            logger.warning(f"Gemini claim extraction failed: {exc}")

    if groq_client is not None:
        try:
            response = await groq_client.chat.completions.create(
                model="openai/gpt-oss-20b",
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
            )
            return parse_claims(response.choices[0].message.content)
        except Exception as exc:
            logger.warning(f"Groq claim extraction failed: {exc}")

    if hf_client is not None:
        try:
            response = await hf_client.chat.completions.create(
                model=settings.hf_model,
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
            )
            return parse_claims(response.choices[0].message.content)
        except Exception as exc:
            logger.warning(f"Hugging Face claim extraction failed: {exc}")

    return []


async def verify_claim(claim: str, sources: list[dict] | None = None) -> dict:
    if not isinstance(claim, str) or not claim.strip():
        raise ValueError("A claim is required.")

    if not sources:
        return {
            "claim": claim,
            "status": "insufficient_evidence",
            "explanation": "No sources were provided to verify this claim.",
            "sourceUrls": [],
        }

    evidence = []
    for source in sources:
        url = source.get("url")
        content = source.get("content")
        if isinstance(url, str) and isinstance(content, str) and content.strip():
            evidence.append(
                {
                    "id": len(evidence) + 1,
                    "title": str(source.get("title") or "Untitled source"),
                    "url": url,
                    "content": content[:6000],
                }
            )

    if not evidence:
        return {
            "claim": claim,
            "status": "insufficient_evidence",
            "explanation": "No usable source content was available.",
            "sourceUrls": [],
        }

    prompt = (
        "You are a careful fact-checking assistant.\n\n"
        "TASK:\nEvaluate this exact factual claim using ONLY the supplied source content.\n\n"
        f"CLAIM:\n{claim}\n\n"
        f"EVIDENCE:\n{json.dumps(evidence)}\n\n"
        'Return ONLY valid JSON in this format:\n'
        '{\n  "status": "supported",\n  "explanation": "A concise explanation based on the evidence.",\n  "sourceIds": [1]\n}\n\n'
        'Allowed status values: "supported", "contradicted", "insufficient_evidence".\n'
        "Use only the supplied source content. Do not invent facts or sourceIds. Do not put Markdown fences around the JSON."
    )

    for ask_fn in (ask_gemini, ask_groq, ask_huggingface):
        try:
            raw_answer = await ask_fn(prompt, [])
            if not raw_answer:
                continue
            json_text = re.sub(r"^```(?:json)?\s*", "", raw_answer, flags=re.IGNORECASE)
            json_text = re.sub(r"\s*```$", "", json_text).strip()
            result = json.loads(json_text)

            status = result.get("status")
            explanation = result.get("explanation")
            source_ids = result.get("sourceIds")
            if (
                status not in {"supported", "contradicted", "insufficient_evidence"}
                or not isinstance(explanation, str)
                or not isinstance(source_ids, list)
            ):
                continue

            id_to_url = {item["id"]: item["url"] for item in evidence}
            source_urls = [id_to_url[sid] for sid in source_ids if sid in id_to_url]

            return {
                "claim": claim,
                "status": status,
                "explanation": explanation,
                "sourceUrls": source_urls,
            }
        except Exception as exc:
            logger.warning(f"Claim verification provider failed: {exc}")

    return {
        "claim": claim,
        "status": "insufficient_evidence",
        "explanation": "Verification could not be completed using the available sources.",
        "sourceUrls": [],
    }
