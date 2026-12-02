import pytest
from fastapi.testclient import TestClient

from app.errors import InvalidSpecError, LLMError
from app.main import app
from app.routers.agent import get_agent
from app.schemas import Command, ExecutedStep
from app.services.agent import TOOL_NAME, Agent
from tests.conftest import FakeLLM

SPEC = {
    "paths": {
        "/login": {"post": {"summary": "login", "requestBody": {"content": {"application/json": {"schema": {"type": "object"}}}}}},
        "/users": {
            "get": {"summary": "list"},
            "post": {"requestBody": {"content": {"application/json": {"schema": {"$ref": "#/components/schemas/User"}}}}},
        },
        "/users/{id}": {"get": {"parameters": [{"name": "id", "in": "path", "required": True}]}},
    },
    "components": {"schemas": {"User": {"type": "object", "properties": {"name": {"type": "string"}}}}},
}


def test_tool_call_is_forced_with_pydantic_schema(index):
    llm = FakeLLM({"message": "ok", "commands": [{"method": "GET", "path": "/users/5"}], "done": True})
    result = Agent(llm, index).plan("get user 5", SPEC)
    call = llm.calls[0]
    assert call["tool"] == TOOL_NAME
    assert set(call["parameters"]["properties"]) == {"message", "commands", "done"}
    assert "$ref" not in str(call["parameters"])
    assert [c.path for c in result.commands] == ["/users/5"]
    assert "properties" in call["system"]  # $ref do body foi resolvido


def test_unknown_routes_and_methods_are_dropped(index):
    llm = FakeLLM(
        {
            "message": "x",
            "done": False,
            "commands": [
                {"method": "GET", "path": "/users/5?x=1"},
                {"method": "DELETE", "path": "/users/5"},
                {"method": "GET", "path": "/invented"},
            ],
        }
    )
    result = Agent(llm, index).plan("p", SPEC)
    assert len(result.commands) == 1
    assert "Dropped 2" in result.message
    assert result.done is False


def test_no_valid_commands_forces_done(index):
    llm = FakeLLM({"message": "x", "done": False, "commands": [{"method": "GET", "path": "/invented"}]})
    assert Agent(llm, index).plan("p", SPEC).done is True


def test_invalid_output_is_retried_once_with_error_feedback(index):
    llm = FakeLLM("not json", {"message": "ok", "commands": [], "done": True})
    result = Agent(llm, index).plan("p", SPEC)
    assert result.message == "ok"
    assert len(llm.calls) == 2
    assert "invalid" in llm.calls[1]["messages"][-1]["content"]


def test_persistent_invalid_output_raises(index):
    with pytest.raises(LLMError):
        Agent(FakeLLM("garbage"), index).plan("p", SPEC)


def test_empty_spec_raises(index):
    with pytest.raises(InvalidSpecError):
        Agent(FakeLLM({}), index).plan("p", {"paths": {}})


def test_history_is_sanitized_before_reaching_llm(index):
    history = [
        ExecutedStep(
            index=0,
            command=Command(method="POST", path="/login", body={"user": "a"}),
            status=200,
            response={"access_token": "SEGREDO-123", "user": {"id": 1}},
        )
    ]
    llm = FakeLLM({"message": "", "commands": [], "done": True})
    Agent(llm, index).plan("test the protected route", SPEC, history)
    sent = str(llm.calls[0]["messages"])
    assert "SEGREDO-123" not in sent
    assert "{{0.access_token}}" in sent


def test_endpoint_maps_errors_to_http_status(index):
    app.dependency_overrides[get_agent] = lambda: Agent(FakeLLM("garbage"), index)
    try:
        client = TestClient(app)
        assert client.post("/ai/command", json={"prompt": "x", "openapi": SPEC}).status_code == 502
        assert client.post("/ai/command", json={"prompt": "", "openapi": SPEC}).status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_endpoint_accepts_history(index):
    llm = FakeLLM({"message": "fim", "commands": [], "done": True})
    app.dependency_overrides[get_agent] = lambda: Agent(llm, index)
    try:
        body = {
            "prompt": "x",
            "openapi": SPEC,
            "history": [{"index": 0, "command": {"method": "GET", "path": "/users"}, "status": 200, "response": []}],
        }
        res = TestClient(app).post("/ai/command", json=body)
        assert res.status_code == 200 and res.json()["done"] is True
    finally:
        app.dependency_overrides.clear()
