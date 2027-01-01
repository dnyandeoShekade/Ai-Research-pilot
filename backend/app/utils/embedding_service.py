import cohere

from app.config import settings

_cohere_client: cohere.AsyncClientV2 | None = (
    cohere.AsyncClientV2(api_key=settings.cohere_api_key)
    if settings.cohere_api_key
    else None
)


async def generate_embedding(
    text: str, input_type: str = "search_document"
) -> list[float]:
    """Generate a 1024-d float embedding using Cohere embed-english-v3.0."""
    if not text or not isinstance(text, str):
        raise ValueError("Text is required to generate an embedding.")

    if _cohere_client is None:
        raise RuntimeError("Cohere API key is not configured.")

    response = await _cohere_client.embed(
        model="embed-english-v3.0",
        texts=[text],
        input_type=input_type,
        embedding_types=["float"],
    )

    vector = response.embeddings.float_[0]
    if not vector:
        raise RuntimeError("Cohere returned an empty embedding.")

    return list(vector)
