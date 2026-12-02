from app.services.agent import Agent
from app.services.openapi import summarize_operations
from tests.conftest import FakeLLM


def big_spec(n=30):
    paths = {f"/resource{i}/items": {"get": {"summary": f"list resource number{i}"}} for i in range(n)}
    paths["/billing/invoices"] = {"get": {"summary": "invoices billing"}}
    paths["/auth/login"] = {"post": {"summary": "login authenticate"}}
    return {"paths": paths}


def test_small_api_skips_rag(index):
    ops = summarize_operations(big_spec(3))
    assert index.select("qualquer", ops) == ops


def test_large_api_returns_only_relevant_operations(rag_index):
    ops = summarize_operations(big_spec())
    selected = rag_index.select("invoices billing", ops)
    assert len(selected) == 2
    assert "/billing/invoices" in {o["path"] for o in selected}


def test_always_include_keeps_operations_from_history(rag_index):
    ops = summarize_operations(big_spec())
    selected = rag_index.select("invoices billing", ops, always_include={"POST /auth/login"})
    assert "/auth/login" in {o["path"] for o in selected}


def test_index_is_reused_and_bounded(rag_index):
    for n in range(12):
        rag_index.select("x", summarize_operations(big_spec(25 + n)))
    assert len(rag_index._collections) <= 8


def test_agent_prompt_contains_only_retrieved_operations(rag_index):
    llm = FakeLLM({"message": "", "commands": [], "done": True})
    Agent(llm, rag_index).plan("invoices billing", big_spec())
    system = llm.calls[0]["system"]
    assert "/billing/invoices" in system
    assert system.count('"method"') == 2
