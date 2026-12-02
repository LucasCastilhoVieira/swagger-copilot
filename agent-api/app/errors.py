class AgentError(Exception):
    """Agent domain error. `status_code` is the HTTP status returned to the client."""

    status_code = 500


class InvalidSpecError(AgentError):
    status_code = 422


class LLMError(AgentError):
    status_code = 502
