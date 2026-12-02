import requests

from app.config import Settings
from app.errors import LLMError

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqClient:
    def __init__(self, settings: Settings):
        self._settings = settings

    def call_tool(self, system: str, messages: list[dict], tool_name: str, parameters: dict) -> str:
        """Forces the LLM to call `tool_name` and returns the call arguments (raw JSON).

        The schema is sent in the request, so the model is guided to produce the right structure
        instead of free text. Final validation is still done by Pydantic.
        """
        if not self._settings.groq_api_key:
            raise LLMError("GROQ_API_KEY is not configured on the server")

        payload = {
            "model": self._settings.groq_model,
            "temperature": 0.1,
            "messages": [{"role": "system", "content": system}, *messages],
            "tools": [{"type": "function", "function": {"name": tool_name, "parameters": parameters}}],
            "tool_choice": {"type": "function", "function": {"name": tool_name}},
        }
        try:
            response = requests.post(
                GROQ_URL,
                headers={"Authorization": f"Bearer {self._settings.groq_api_key}"},
                json=payload,
                timeout=self._settings.llm_timeout_seconds,
            )
        except requests.RequestException as exc:
            raise LLMError(f"Failed to reach the LLM: {exc}") from exc

        if response.status_code != 200:
            raise LLMError(f"LLM responded with {response.status_code}: {response.text[:300]}")

        try:
            return response.json()["choices"][0]["message"]["tool_calls"][0]["function"]["arguments"]
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise LLMError("The LLM did not call the expected tool") from exc

