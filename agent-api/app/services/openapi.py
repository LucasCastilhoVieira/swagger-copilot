"""Helpers to summarize an OpenAPI spec for the LLM and validate what it returns."""
import re
from typing import Any

from app.errors import InvalidSpecError
from app.schemas import Command

HTTP_METHODS = {"get", "post", "put", "patch", "delete"}
MAX_REF_DEPTH = 4


def resolve_refs(node: Any, spec: dict, depth: int = 0) -> Any:
    """Recursively expands `$ref`, with a depth limit to avoid cycles."""
    if isinstance(node, list):
        return [resolve_refs(item, spec, depth) for item in node]
    if not isinstance(node, dict):
        return node

    ref = node.get("$ref")
    if isinstance(ref, str) and ref.startswith("#/"):
        if depth >= MAX_REF_DEPTH:
            return {"$ref": ref}
        target: Any = spec
        for part in ref[2:].split("/"):
            target = target.get(part, {}) if isinstance(target, dict) else {}
        return resolve_refs(target, spec, depth + 1)

    return {key: resolve_refs(value, spec, depth) for key, value in node.items()}


def _body_schema(operation: dict, spec: dict) -> Any:
    content = (operation.get("requestBody") or {}).get("content") or {}
    media = content.get("application/json") or next(iter(content.values()), {})
    schema = media.get("schema")
    return resolve_refs(schema, spec) if schema else None


def summarize_operations(spec: dict) -> list[dict]:
    """Reduces the OpenAPI spec to a compact list of operations with resolved schemas."""
    paths = spec.get("paths")
    if not isinstance(paths, dict) or not paths:
        raise InvalidSpecError("OpenAPI spec is empty or has no paths")

    operations = []
    for path, item in paths.items():
        for method, op in item.items():
            if method.lower() not in HTTP_METHODS or not isinstance(op, dict):
                continue
            operations.append(
                {
                    "method": method.upper(),
                    "path": path,
                    "summary": op.get("summary") or op.get("description", ""),
                    "parameters": [
                        {
                            "name": p.get("name"),
                            "in": p.get("in"),
                            "required": p.get("required", False),
                            "schema": resolve_refs(p.get("schema"), spec),
                        }
                        for p in resolve_refs(item.get("parameters", []) + op.get("parameters", []), spec)
                    ],
                    "body": _body_schema(op, spec),
                }
            )
    if not operations:
        raise InvalidSpecError("OpenAPI spec has no HTTP operations")
    return operations


def _template_to_regex(template: str) -> re.Pattern:
    parts = re.split(r"(\{[^}]+\})", template)
    pattern = "".join("[^/]+" if p.startswith("{") else re.escape(p) for p in parts)
    return re.compile(f"^{pattern}$")


def template_matches(template: str, concrete_path: str) -> bool:
    return bool(_template_to_regex(template).match(concrete_path.split("?", 1)[0]))


def is_known_operation(command: Command, spec: dict) -> bool:
    """True if the method and path (without query string) exist in the OpenAPI spec."""
    return any(
        command.method.lower() in item and template_matches(template, command.path)
        for template, item in spec.get("paths", {}).items()
    )
