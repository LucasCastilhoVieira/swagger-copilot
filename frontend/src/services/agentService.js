import { AI_BACKEND_URL } from '../config';

/**
 * Asks the AI backend for the next round of commands.
 * `history` is the list of steps already executed: `{ index, command, status, data }`.
 * Returns `{ message, commands, done }`.
 */
export async function requestCommands(prompt, openapi, history = []) {
  let res;
  try {
    res = await fetch(`${AI_BACKEND_URL}/ai/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        openapi,
        history: history.map(({ index, command, status, data }) => ({ index, command, status, response: data })),
      }),
    });
  } catch {
    throw new Error(`Could not reach the AI backend at ${AI_BACKEND_URL}`);
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof payload.detail === 'string' ? payload.detail : `HTTP ${res.status}`;
    throw new Error(detail);
  }
  return payload;
}
