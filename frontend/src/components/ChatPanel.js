import { useEffect, useRef, useState } from 'react';
import { useAgentChat } from '../hooks/useAgentChat';
import { exportPytest, downloadText } from '../services/pytestExporter';
import { isMutating } from '../services/requestExecutor';
import './ChatPanel.css';

const label = (command) => `${command.method} ${command.path}`;

function Message({ msg, canAct, onConfirm, onCancel, onDetails }) {
  switch (msg.kind) {
    case 'confirm':
      return (
        <div className="chat-bubble agent">
          <p>These commands change data. Run them?</p>
          <ul>
            {msg.commands.map((c, i) => (
              <li key={i} className={isMutating(c) ? 'mutating' : ''}>{label(c)}</li>
            ))}
          </ul>
          {canAct && (
            <div className="chat-actions">
              <button className="primary" onClick={onConfirm}>Run</button>
              <button onClick={onCancel}>Cancel</button>
            </div>
          )}
        </div>
      );
    case 'running':
      return <div className="chat-bubble agent running">⏳ {label(msg.command)}…</div>;
    case 'result':
      return (
        <div className={`chat-bubble agent ${msg.step.ok ? 'success' : 'error'}`}>
          {msg.step.ok ? '✅' : '❌'} #{msg.step.index} {label(msg.step.resolved)} → {msg.step.status || 'error'}
          <button className="link" onClick={() => onDetails(msg.step)}>View details</button>
        </div>
      );
    default:
      return <div className={`chat-bubble ${msg.role} ${msg.kind === 'error' ? 'error' : ''}`}>{msg.text}</div>;
  }
}

export default function ChatPanel({ apiUrl, spec, onShowDetails }) {
  const { messages, busy, pending, steps, send, reset, confirm, cancel } = useAgentChat({ apiUrl, spec });
  const [prompt, setPrompt] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const submit = () => {
    const text = prompt.trim();
    if (!text || busy || pending || !spec) return;
    setPrompt('');
    send(text);
  };

  const exportTest = () => downloadText('test_agent_flow.py', exportPytest(steps, apiUrl));

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const lastConfirmId = [...messages].reverse().find((m) => m.kind === 'confirm')?.id;

  return (
    <div className="chat">
      <h3>AI Agent</h3>
      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="chat-empty">Ask for something, e.g. “list the users” or “get the user with id 2”.</p>
        )}
        {messages.map((msg) => (
          <Message
            key={msg.id}
            msg={msg}
            canAct={pending && msg.id === lastConfirmId && !busy}
            onConfirm={confirm}
            onCancel={cancel}
            onDetails={onShowDetails}
          />
        ))}
        <div ref={endRef} />
      </div>
      <textarea
        placeholder={spec ? 'Type your request (Enter to send)' : 'Waiting for OpenAPI…'}
        value={prompt}
        disabled={!spec}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <button className="send-btn" onClick={submit} disabled={busy || pending || !spec}>
        {busy ? 'Working…' : 'Send'}
      </button>
      <div className="chat-footer">
        <button onClick={exportTest} disabled={!steps.some((s) => s.status > 0)}>Export pytest</button>
        <button onClick={reset} disabled={busy || messages.length === 0}>Clear chat</button>
      </div>
    </div>
  );
}
