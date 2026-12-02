from typing import Any, Literal

from pydantic import BaseModel, Field

HttpMethod = Literal["GET", "POST", "PUT", "PATCH", "DELETE"]


class Command(BaseModel):
    """An HTTP request the agent wants to run against the target API.

    `path`, `headers` and `body` may contain references like `{{N.field.sub}}` to the response
    body of step N. The browser resolves them right before executing.
    """

    method: HttpMethod
    path: str = Field(description="Concrete path, e.g. /users/5?active=true, or with a reference: /users/{{0.id}}")
    headers: dict[str, str] = Field(default_factory=dict)
    body: dict[str, Any] | list[Any] | None = None


class ExecutedStep(BaseModel):
    """Result of a command already executed by the browser."""

    index: int = Field(ge=0)
    command: Command
    status: int
    response: Any = None


class AgentRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    openapi: dict[str, Any]
    history: list[ExecutedStep] = Field(default_factory=list, max_length=50)


class AgentResponse(BaseModel):
    message: str = Field(default="", description="Short text for the user")
    commands: list[Command] = Field(default_factory=list, description="Next commands to execute")
    done: bool = Field(
        default=True,
        description="false if the results of these commands are needed to decide the next steps",
    )
