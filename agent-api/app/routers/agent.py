from functools import lru_cache

from fastapi import APIRouter, Depends

from app.config import get_settings
from app.schemas import AgentRequest, AgentResponse
from app.services.agent import Agent
from app.services.llm import GroqClient
from app.services.retrieval import OperationIndex

router = APIRouter(prefix="/ai", tags=["AI"])


@lru_cache
def get_agent() -> Agent:
    settings = get_settings()
    index = OperationIndex(settings.rag_threshold, settings.rag_top_k)
    return Agent(GroqClient(settings), index)


@router.post("/command", response_model=AgentResponse)
def create_commands(data: AgentRequest, agent: Agent = Depends(get_agent)) -> AgentResponse:
    """Plans the next round of HTTP commands. Execution and the loop are handled by the client."""
    return agent.plan(data.prompt, data.openapi, data.history)
