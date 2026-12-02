# Swagger AI Agent

Swagger UI com um chat de IA embutido. Você informa a URL de uma API que expõe `/openapi.json`, vê a documentação no Swagger e pede em linguagem natural o que quer testar (ex.: "busque o usuário 2", "liste os usuários"). O agente gera as requisições e o navegador as executa.

## Arquitetura

```
┌────────────────────┐   1. prompt + OpenAPI    ┌──────────────┐        ┌──────┐
│ frontend    │ ───────────────────────▶ │   agent-api    │ ─────▶ │ Groq │
│ (React + Swagger)  │ ◀─────────────────────── │  (FastAPI)   │ ◀───── │ LLM  │
└─────────┬──────────┘   2. comandos validados  └──────────────┘        └──────┘
          │ 3. executa as requisições
          ▼
┌────────────────────┐
│ API alvo           │  (example-api é um exemplo)
└────────────────────┘
```

| Pasta | Função |
|---|---|
| `frontend/` | Frontend React: página inicial, Swagger UI e painel de chat. |
| `agent-api/` | Backend FastAPI que transforma o prompt em comandos HTTP usando o LLM da Groq. |
| `example-api/` | API de exemplo (usuários em memória) para testar o fluxo. |

### Decisões de projeto

- **O backend de IA não executa requisições.** Ele só planeja. Quem chama a API alvo é o navegador, então a API alvo pode ser `localhost` e nenhuma credencial passa pelo servidor de IA.
- **Saída do LLM é validada.** O LLM responde em modo JSON. O backend valida o formato com Pydantic e descarta qualquer comando cujo método e path não existam no OpenAPI.
- **Backend sem estado.** Cada requisição é independente, então vários usuários podem usá-lo ao mesmo tempo.
- **Confirmação para escrita.** Comandos `POST/PUT/PATCH/DELETE` só rodam depois que o usuário clica em "Executar" no chat. `GET` roda direto.
- **Chave de API fora do código.** A `GROQ_API_KEY` vem de variável de ambiente.

## Como rodar

Requisitos: Python 3.10+, Node 18+ e uma chave da Groq (https://console.groq.com/keys).

### 1. Backend de IA (porta 8080)

```bash
cd agent-api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # preencha GROQ_API_KEY
uvicorn app.main:app --port 8080 --reload
```

### 2. API de exemplo (porta 8001)

```bash
cd example-api
pip install -r requirements.txt
uvicorn app.main:app --port 8001 --reload
```

### 3. Frontend (porta 3000)

```bash
cd frontend
npm install
npm start
```

Abra http://localhost:3000, informe `http://localhost:8001` e use o chat.

## Configuração

| Variável | Onde | Padrão |
|---|---|---|
| `GROQ_API_KEY` | `agent-api/.env` | (obrigatória) |
| `GROQ_MODEL` | `agent-api/.env` | `llama-3.3-70b-versatile` |
| `LLM_TIMEOUT_SECONDS` | `agent-api/.env` | `30` |
| `CORS_ORIGINS` | `agent-api/.env` | `http://localhost:3000` |
| `REACT_APP_AI_URL` | `frontend/.env` | `http://localhost:8080` |

A API alvo precisa permitir CORS para a origem do frontend, já que o navegador faz as chamadas.

## API do backend de IA

`POST /ai/command`

```json
{ "prompt": "busque o usuário 2", "openapi": { "...": "spec completo" } }
```

Resposta:

```json
{
  "message": "Buscando o usuário 2.",
  "commands": [{ "method": "GET", "path": "/api/test/v1/user/get_id/2", "headers": {}, "body": null }]
}
```

Erros: `422` (prompt vazio ou OpenAPI sem rotas), `502` (falha ou resposta inválida do LLM).

## Testes

```bash
cd agent-api && pytest
```
