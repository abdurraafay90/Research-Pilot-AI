import math
from typing import Any

import requests

from app.config import get_settings


class EmbeddingError(RuntimeError):
    pass


def _normalize(vector: list[float]) -> list[float]:
    magnitude = math.sqrt(sum(value * value for value in vector))
    if magnitude == 0:
        return vector
    return [value / magnitude for value in vector]


def _embed_batch(texts: list[str]) -> list[list[float]]:
    settings = get_settings()
    if not settings.openai_api_key:
        raise EmbeddingError("OPENAI_API_KEY is required because embeddings are generated with the OpenAI API.")

    response = requests.post(
        settings.openai_base_url.rstrip("/") + "/embeddings",
        headers={
            "Authorization": f"Bearer {settings.openai_api_key}",
            "Content-Type": "application/json",
        },
        json={"model": settings.openai_embedding_model, "input": texts},
        timeout=120,
    )
    if response.status_code >= 400:
        raise EmbeddingError(f"OpenAI embeddings API error {response.status_code}: {response.text[:500]}")

    payload: dict[str, Any] = response.json()
    data = sorted(payload.get("data", []), key=lambda item: item.get("index", 0))
    if len(data) != len(texts):
        raise EmbeddingError("OpenAI embeddings API returned an unexpected number of embeddings.")
    return [_normalize(item["embedding"]) for item in data]


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    embeddings: list[list[float]] = []
    batch_size = 64
    for start in range(0, len(texts), batch_size):
        embeddings.extend(_embed_batch(texts[start : start + batch_size]))
    return embeddings
