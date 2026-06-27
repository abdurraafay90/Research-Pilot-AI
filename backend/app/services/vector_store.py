from typing import Any

import chromadb

from app.config import get_settings
from app.services.chunker import PaperChunk
from app.services.embeddings import embed_texts


LEGACY_COLLECTION_NAME = "paper_chunks"


def _collection_name() -> str:
    settings = get_settings()
    normalized_model = "".join(character if character.isalnum() else "_" for character in settings.openai_embedding_model)
    return f"paper_chunks_{normalized_model.lower()}"


def _client():
    settings = get_settings()
    return chromadb.PersistentClient(path=str(settings.chroma_dir))


def _collection():
    client = _client()
    return client.get_or_create_collection(name=_collection_name(), metadata={"hnsw:space": "cosine"})


def _delete_from_collection(collection_name: str, paper_id: str) -> None:
    client = _client()
    try:
        collection = client.get_collection(name=collection_name)
    except Exception:
        return
    collection.delete(where={"paper_id": paper_id})


def store_chunks(paper_id: str, chunks: list[PaperChunk]) -> None:
    if not chunks:
        return
    collection = _collection()
    documents = [chunk.text for chunk in chunks]
    embeddings = embed_texts(documents)
    ids = [f"{paper_id}:{chunk.chunk_index}" for chunk in chunks]
    metadatas = [
        {
            "paper_id": paper_id,
            "page_number": chunk.page_number,
            "section_name": chunk.section_name,
            "chunk_index": chunk.chunk_index,
            "embedding_model": get_settings().openai_embedding_model,
        }
        for chunk in chunks
    ]
    collection.add(ids=ids, documents=documents, embeddings=embeddings, metadatas=metadatas)


def delete_paper_chunks(paper_id: str) -> None:
    _delete_from_collection(_collection_name(), paper_id)
    _delete_from_collection(LEGACY_COLLECTION_NAME, paper_id)


def get_chunks_by_sections(paper_id: str, section_terms: list[str], limit: int = 10) -> list[dict[str, Any]]:
    collection = _collection()
    results = collection.get(where={"paper_id": paper_id}, include=["documents", "metadatas"])
    docs = results.get("documents", [])
    metas = results.get("metadatas", [])
    lowered_terms = [term.lower() for term in section_terms]
    selected: list[dict[str, Any]] = []
    for doc, meta in zip(docs, metas):
        section_name = str(meta.get("section_name", ""))
        if any(term in section_name.lower() for term in lowered_terms):
            selected.append({"text": doc, "metadata": meta})
            if len(selected) >= limit:
                break
    return selected


def retrieve_chunks(paper_id: str, query: str, top_k: int = 5) -> list[dict[str, Any]]:
    collection = _collection()
    query_embedding = embed_texts([query])[0]
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where={"paper_id": paper_id},
        include=["documents", "metadatas", "distances"],
    )
    documents = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]
    return [
        {"text": doc, "metadata": meta, "distance": distance}
        for doc, meta, distance in zip(documents, metadatas, distances)
    ]
