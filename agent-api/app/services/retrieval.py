"""RAG over OpenAPI operations: indexes one operation per document in ChromaDB
and retrieves only the ones most relevant to the prompt, to support large APIs."""
import hashlib
import json
import threading
from collections import OrderedDict

import chromadb

MAX_COLLECTIONS = 8


def _doc(op: dict) -> str:
    params = ", ".join(p["name"] for p in op["parameters"] if p.get("name"))
    body = json.dumps(op["body"], ensure_ascii=False)[:600] if op["body"] else ""
    return f'{op["method"]} {op["path"]}. {op["summary"]}. params: {params}. body: {body}'


def _op_id(op: dict) -> str:
    return f'{op["method"]} {op["path"]}'


class OperationIndex:
    """In-memory vector index. One collection per spec (content hash); the oldest are evicted."""

    def __init__(self, threshold: int, top_k: int, embedding_function=None):
        self._threshold = threshold
        self._top_k = top_k
        self._embedding_function = embedding_function
        self._client = chromadb.EphemeralClient(settings=chromadb.Settings(anonymized_telemetry=False))
        self._collections: OrderedDict[str, object] = OrderedDict()
        self._lock = threading.Lock()

    def select(self, prompt: str, operations: list[dict], always_include: set[str] = frozenset()) -> list[dict]:
        """Returns the relevant operations. Small APIs pass through whole, without RAG.

        `always_include` (ids "METHOD path") forces operations already used in the flow, such as login.
        """
        if len(operations) <= self._threshold:
            return operations

        collection = self._collection_for(operations)
        found = collection.query(query_texts=[prompt], n_results=min(self._top_k, len(operations)))
        wanted = set(found["ids"][0]) | always_include
        return [op for op in operations if _op_id(op) in wanted]

    def _collection_for(self, operations: list[dict]):
        key = "spec_" + hashlib.sha256(json.dumps(operations, sort_keys=True).encode()).hexdigest()[:24]
        with self._lock:
            if key in self._collections:
                self._collections.move_to_end(key)
                return self._collections[key]

            collection = self._client.get_or_create_collection(
                key, embedding_function=self._embedding_function, metadata={"hnsw:space": "cosine"}
            )
            if collection.count() == 0:
                collection.add(ids=[_op_id(o) for o in operations], documents=[_doc(o) for o in operations])
            self._collections[key] = collection

            while len(self._collections) > MAX_COLLECTIONS:
                old, _ = self._collections.popitem(last=False)
                self._client.delete_collection(old)
            return collection
