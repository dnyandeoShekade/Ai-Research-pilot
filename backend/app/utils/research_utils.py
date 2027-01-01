import re
from urllib.parse import urlparse, urlunparse

from tavily import AsyncTavilyClient

from app.config import settings

tvly: AsyncTavilyClient | None = (
    AsyncTavilyClient(api_key=settings.tavily_api_key)
    if settings.tavily_api_key
    else None
)

_STOP_WORDS = {
    "the", "is", "was", "are", "were", "a", "an",
    "of", "in", "on", "at", "to", "for", "by",
    "and", "or", "that", "this", "with", "from",
    "it", "be", "as", "created", "invented",
}


async def search_web(question: str) -> list[dict]:
    """Search the web via Tavily and return normalized source dictionaries."""
    if tvly is None:
        raise RuntimeError("Tavily API key is not configured.")

    result = await tvly.search(
        query=question,
        search_depth="advanced",
        max_results=5,
    )

    sources = []
    for item in result.get("results", []):
        url = item.get("url")
        content = item.get("content")
        if isinstance(url, str) and isinstance(content, str) and content.strip():
            sources.append(
                {
                    "title": item.get("title") or "Untitled source",
                    "url": url,
                    "content": content.strip(),
                    "score": item.get("score") if isinstance(item.get("score"), (int, float)) else None,
                }
            )
    return sources


def clean_research_answer(text: str | None) -> str:
    """Unescape common escaped Markdown characters and clean trailing whitespace."""
    if not isinstance(text, str):
        return ""

    cleaned = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|>~<>])", r"\1", text)
    cleaned = cleaned.replace("\\/", "/")
    cleaned = re.sub(r"\\(?=https?:)", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[ \t]+\n", "\n", cleaned)
    return cleaned.strip()


def normalize_url(value: str | None) -> str | None:
    """Normalize an HTTP/HTTPS URL and strip fragments."""
    if not value or not isinstance(value, str):
        return None
    try:
        parsed = urlparse(value.strip())
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return None
        return urlunparse(parsed._replace(fragment=""))
    except Exception:
        return None


def validate_citation_urls(answer: str, sources: list[dict] | None = None) -> str:
    """Keep Markdown links and raw URLs only when they match retrieved Tavily sources."""
    allowed_urls: dict[str, dict] = {}
    for source in sources or []:
        norm = normalize_url(source.get("url"))
        if norm:
            allowed_urls[norm] = {
                "title": source.get("title") or "Verified source",
                "url": norm,
            }

    result = clean_research_answer(answer)

    def replace_md_link(match: re.Match) -> str:
        title, url = match.group(1), match.group(2)
        norm = normalize_url(url.replace("&amp;", "&"))
        if not norm or norm not in allowed_urls:
            return title
        return f"[{title}]({norm})"

    result = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", replace_md_link, result)

    for source in allowed_urls.values():
        escaped_title = re.escape(source["title"])
        pattern = re.compile(rf"\[([^\]]+)\]\(\s*{escaped_title}\s*\)", re.IGNORECASE)
        result = pattern.sub(f"[{source['title']}]({source['url']})", result)

    def replace_raw_url(match: re.Match) -> str:
        url = match.group(0)
        trailing_match = re.search(r"[.,;]+$", url)
        trailing = trailing_match.group(0) if trailing_match else ""
        candidate = url[: len(url) - len(trailing)] if trailing else url
        norm = normalize_url(candidate)
        return (candidate + trailing) if (norm and norm in allowed_urls) else trailing

    result = re.sub(r"https?://[^\s<>)\]]+", replace_raw_url, result)
    return result


def rank_sources_by_relevance(claim: str, sources: list[dict] | None = None) -> list[dict]:
    """Score sources by keyword overlap against a factual claim."""
    cleaned_claim = re.sub(r"[^a-z0-9\s]", " ", claim.lower())
    keywords = [
        word
        for word in cleaned_claim.split()
        if len(word) > 2 and word not in _STOP_WORDS
    ]

    ranked = []
    for source in sources or []:
        title = (source.get("title") or "").lower()
        content = (source.get("content") or "").lower()
        score = 0
        for word in keywords:
            if word in title:
                score += 3
            if word in content:
                score += 1
        if score > 0:
            ranked.append({**source, "relevanceScore": score})

    ranked.sort(key=lambda s: s["relevanceScore"], reverse=True)
    return ranked


def build_verified_sources(sources: list[dict] | None = None) -> str:
    """Format deduplicated verified sources as a Markdown list."""
    seen: set[str] = set()
    verified: list[dict] = []
    for source in sources or []:
        norm = normalize_url(source.get("url"))
        if not norm or norm in seen:
            continue
        seen.add(norm)
        verified.append({"title": source.get("title") or norm, "url": norm})

    if not verified:
        return ""

    lines = [f"- [{s['title']}]({s['url']})" for s in verified]
    return "### Sources\n" + "\n".join(lines)
