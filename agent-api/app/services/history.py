"""Prepares the execution history for the LLM: strips secrets and limits size."""
import json
import re
from typing import Any

from app.schemas import ExecutedStep

SENSITIVE_KEY = re.compile(r"token|secret|password|passwd|authorization|api[_-]?key|jwt|cookie|session", re.I)
MAX_LIST_ITEMS = 5
MAX_STRING = 200
MAX_STEP_CHARS = 1500
MAX_STEPS = 12


def _redact_hint(index: int, path: str) -> str:
    return f"<hidden; use reference {{{{{index}.{path}}}}}>"


def _sanitize(value: Any, index: int, path: str = "") -> Any:
    if isinstance(value, dict):
        out = {}
        for key, item in value.items():
            child = f"{path}.{key}" if path else key
            if SENSITIVE_KEY.search(key) and not isinstance(item, (dict, list)):
                out[key] = _redact_hint(index, child)
            else:
                out[key] = _sanitize(item, index, child)
        return out
    if isinstance(value, list):
        items = [_sanitize(v, index, f"{path}[{i}]") for i, v in enumerate(value[:MAX_LIST_ITEMS])]
        if len(value) > MAX_LIST_ITEMS:
            items.append(f"... (+{len(value) - MAX_LIST_ITEMS} items)")
        return items
    if isinstance(value, str) and len(value) > MAX_STRING:
        return value[:MAX_STRING] + "..."
    return value


def sanitize_history(history: list[ExecutedStep]) -> list[dict]:
    """Latest steps with secrets removed from responses. Secrets become reference hints like `{{N.field}}`."""
    steps = []
    for step in history[-MAX_STEPS:]:
        response = json.dumps(_sanitize(step.response, step.index), ensure_ascii=False, separators=(",", ":"))
        if len(response) > MAX_STEP_CHARS:
            response = response[:MAX_STEP_CHARS] + "...(truncated)"
        steps.append(
            {
                "step": step.index,
                "request": f"{step.command.method} {step.command.path}",
                "status": step.status,
                "response": response,
            }
        )
    return steps
