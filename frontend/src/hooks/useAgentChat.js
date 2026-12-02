import { useCallback, useRef, useState } from 'react';
import { requestCommands } from '../services/agentService';
import { executeCommand, isMutating } from '../services/requestExecutor';

/** Max agent -> API rounds per request, so a looping LLM cannot fire requests endlessly. */
export const MAX_ROUNDS = 6;

let nextId = 1;
const message = (fields) => ({ id: nextId++, ...fields });

/**
 * Chat state for the agent.
 *
 * Each request runs in rounds: the backend plans, the browser executes and sends the results back
 * until the agent signals `done`. Rounds with POST/PUT/PATCH/DELETE wait for user confirmation.
 * Executed steps are kept for the whole session, so the agent remembers what it already did (e.g. login).
 */
export function useAgentChat({ apiUrl, spec }) {
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [steps, setSteps] = useState([]);
  const stepsRef = useRef([]);
  const busyRef = useRef(false);
  const decisionRef = useRef(null);

  const push = useCallback((fields) => setMessages((prev) => [...prev, message(fields)]), []);

  const askConfirmation = useCallback(
    (commands) =>
      new Promise((resolve) => {
        decisionRef.current = resolve;
        setPending(true);
        push({ role: 'agent', kind: 'confirm', commands });
      }),
    [push]
  );

  const decide = useCallback((approved) => {
    setPending(false);
    decisionRef.current?.(approved);
    decisionRef.current = null;
  }, []);

  const runCommands = useCallback(
    async (commands) => {
      for (const command of commands) {
        const running = message({ role: 'agent', kind: 'running', command });
        setMessages((prev) => [...prev, running]);

        const step = await executeCommand(apiUrl, command, stepsRef.current.length, stepsRef.current);
        stepsRef.current = [...stepsRef.current, step];
        setSteps(stepsRef.current);
        setMessages((prev) => prev.map((m) => (m.id === running.id ? { ...m, kind: 'result', step } : m)));
      }
    },
    [apiUrl]
  );

  const runAgent = useCallback(
    async (prompt) => {
      for (let round = 1; round <= MAX_ROUNDS; round++) {
        const plan = await requestCommands(prompt, spec, stepsRef.current);
        if (plan.message) push({ role: 'agent', kind: 'text', text: plan.message });
        if (!plan.commands.length) return;

        if (plan.commands.some(isMutating) && !(await askConfirmation(plan.commands))) {
          push({ role: 'agent', kind: 'text', text: 'Execution cancelled.' });
          return;
        }
        await runCommands(plan.commands);
        if (plan.done) return;
      }
      push({ role: 'agent', kind: 'error', text: `Stopped after ${MAX_ROUNDS} rounds without completing the request.` });
    },
    [askConfirmation, push, runCommands, spec]
  );

  const send = useCallback(
    async (prompt) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      push({ role: 'user', kind: 'text', text: prompt });
      try {
        await runAgent(prompt);
      } catch (err) {
        push({ role: 'agent', kind: 'error', text: err.message });
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [push, runAgent]
  );

  const reset = useCallback(() => {
    if (busyRef.current) return;
    stepsRef.current = [];
    setSteps([]);
    setMessages([]);
  }, []);

  return { messages, busy, pending, steps, send, reset, confirm: () => decide(true), cancel: () => decide(false) };
}
