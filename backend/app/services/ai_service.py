import asyncio
import json

from google import genai
from groq import AsyncGroq
from openai import AsyncOpenAI

from app.config import settings
from app.utils.logger import logger
from app.utils.research_utils import clean_research_answer

ai_client: genai.Client | None = (
    genai.Client(api_key=settings.gemini_api_key)
    if settings.gemini_api_key
    else None
)

groq_client: AsyncGroq | None = (
    AsyncGroq(api_key=settings.groq_api_key)
    if settings.groq_api_key
    else None
)

hf_client: AsyncOpenAI | None = (
    AsyncOpenAI(
        base_url="https://router.huggingface.co/v1",
        api_key=settings.hf_token,
    )
    if settings.hf_token
    else None
)

SYSTEM_PROMPT = """You are PaperTrail, a careful AI research assistant.

Write reports with these headings:
## 1. Executive Summary
## 2. Key Findings
## 3. Advantages and Disadvantages
## 4. Real-World Examples
## 5. Conclusion

Citation and accuracy rules:
- Cite factual claims using standard Markdown links:
  [Source title](https://example.com/article).
- Never wrap a Markdown link in extra square brackets.
- Only cite exact URLs supplied in the research sources.
- Ensure each cited source's supplied content supports the specific claim.
- Do not invent facts, statistics, dates, quotes, or URLs.
- Treat forecasts and estimates as forecasts, not established facts.
- For important statistics, identify the source and its stated timeframe.
- If the evidence is insufficient, say "Not verified from the available sources."
- Distinguish verified facts from analysis and recommendations.
- Do not claim that a source was verified if only its title or URL was supplied.
- Prefer relevant primary sources and original research when available.
- Use clear, beginner-friendly language."""


def is_temporary_error(error: Exception) -> bool:
    status = getattr(error, "status_code", None) or getattr(error, "status", None)
    return status in {408, 429, 500, 502, 503, 504}


def build_user_prompt(question: str, sources: list[dict]) -> str:
    # Limit web excerpts before provider token accounting.
    sources = [{k: str(row.get(k) or "")[:cap] for k,cap in
                (("title",140),("url",4000),("content",650))}
               for row in sources[:6] if len(str(row.get("url",""))) <= 500]
    return f"Research question:\n{question}\n\nWeb search results:\n{json.dumps(sources, ensure_ascii=False)}"


async def ask_gemini(question: str, sources: list[dict] | None = None) -> str:
    if ai_client is None:
        raise RuntimeError("Gemini API key is not configured.")

    prompt = f"{SYSTEM_PROMPT}\n\n{build_user_prompt(question, sources or [])}"
    last_error: Exception | None = None

    for attempt in range(2):
        try:
            response = await ai_client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
            )
            text = (response.text or "").strip()
            if not text:
                raise RuntimeError("Gemini returned an empty answer")
            return clean_research_answer(text)
        except Exception as exc:
            last_error = exc
            if not is_temporary_error(exc) or attempt == 1:
                raise
            logger.warning("Gemini temporary error; retrying once...")
            await asyncio.sleep(1.0)

    assert last_error is not None
    raise last_error


async def ask_groq(question: str, sources: list[dict] | None = None) -> str:
    if groq_client is None:
        raise RuntimeError("Groq API key is not configured.")

    completion = await groq_client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": build_user_prompt(question, sources or [])},
        ],
    )
    answer = completion.choices[0].message.content
    if not isinstance(answer, str) or not answer.strip():
        raise RuntimeError("Groq returned an empty answer")
    return clean_research_answer(answer)


async def ask_huggingface(question: str, sources: list[dict] | None = None) -> str:
    if hf_client is None:
        raise RuntimeError("Hugging Face token is not configured.")

    completion = await hf_client.chat.completions.create(
        model=settings.hf_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": build_user_prompt(question, sources or [])},
        ],
    )
    answer = completion.choices[0].message.content
    if not isinstance(answer, str) or not answer.strip():
        raise RuntimeError("Hugging Face returned an empty answer")
    return clean_research_answer(answer)


async def ask_document_ai(question: str, context: str) -> dict[str, str]:
    """Answer a document question strictly from retrieved PDF chunks."""
    doc_prompt = (
        "You are a careful document research assistant.\n"
        "Answer the user's question using ONLY the provided document excerpts.\n"
        "Cite sources inline using [Source X] where applicable.\n"
        "If the excerpts do not contain enough information, state that clearly.\n\n"
        f"DOCUMENT EXCERPTS:\n{context}\n\n"
        f"QUESTION:\n{question}"
    )

    if ai_client is not None:
        try:
            response = await ai_client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=doc_prompt,
            )
            if response.text and response.text.strip():
                return {"answer": clean_research_answer(response.text), "provider": "gemini"}
        except Exception as exc:
            logger.warning(f"Gemini document Q&A failed: {exc}")

    if groq_client is not None:
        try:
            completion = await groq_client.chat.completions.create(
                model="openai/gpt-oss-20b",
                messages=[{"role": "user", "content": doc_prompt}],
            )
            answer = completion.choices[0].message.content
            if isinstance(answer, str) and answer.strip():
                return {"answer": clean_research_answer(answer), "provider": "groq"}
        except Exception as exc:
            logger.warning(f"Groq document Q&A failed: {exc}")

    if hf_client is not None:
        try:
            completion = await hf_client.chat.completions.create(
                model=settings.hf_model,
                messages=[{"role": "user", "content": doc_prompt}],
            )
            answer = completion.choices[0].message.content
            if isinstance(answer, str) and answer.strip():
                return {"answer": clean_research_answer(answer), "provider": "huggingface"}
        except Exception as exc:
            logger.warning(f"Hugging Face document Q&A failed: {exc}")

    raise RuntimeError("No AI provider could answer the document question.")
