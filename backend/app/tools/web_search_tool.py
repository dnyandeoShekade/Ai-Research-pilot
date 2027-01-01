from app.utils.research_utils import search_web


async def web_search_tool(query: str) -> list[dict]:
    if not isinstance(query, str) or not query.strip():
        raise ValueError("A search query is required.")

    results = await search_web(query.strip())
    return [
        {
            "title": src.get("title") or "Untitled source",
            "url": src.get("url"),
            "content": src.get("content") or "",
        }
        for src in (results or [])[:5]
    ]
