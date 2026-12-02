import hashlib
import json

import pytest

from app.services.retrieval import OperationIndex


class FakeEmbedding:
    """Deterministic bag-of-words: documents sharing words end up close together."""

    DIM = 64

    def __init__(self):
        pass

    def name(self):
        return "fake"

    def __call__(self, input):
        vectors = []
        for text in input:
            vec = [0.0] * self.DIM
            for word in text.lower().replace("/", " ").replace("_", " ").split():
                vec[int(hashlib.md5(word.encode()).hexdigest(), 16) % self.DIM] += 1.0
            vectors.append(vec)
        return vectors


class FakeLLM:
    """Returns predefined answers in sequence and records what it received."""

    def __init__(self, *answers):
        self.answers = [a if isinstance(a, str) else json.dumps(a) for a in answers]
        self.calls = []

    def call_tool(self, system, messages, tool_name, parameters):
        self.calls.append({"system": system, "messages": messages, "tool": tool_name, "parameters": parameters})
        return self.answers[min(len(self.calls), len(self.answers)) - 1]


@pytest.fixture
def index():
    return OperationIndex(threshold=1000, top_k=3, embedding_function=FakeEmbedding())


@pytest.fixture
def rag_index():
    return OperationIndex(threshold=2, top_k=2, embedding_function=FakeEmbedding())
