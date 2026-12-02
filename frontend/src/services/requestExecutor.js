import { ReferenceResolutionError, resolveReferences } from './references';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

export const isMutating = (command) => !SAFE_METHODS.includes(command.method);

const hasBody = (body) =>
  body != null && (Array.isArray(body) ? body.length > 0 : Object.keys(body).length > 0);

async function readBody(res) {
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/json')) return res.json();
  const text = await res.text();
  return text ? { body: text } : null;
}

/** The path comes from the LLM: only relative paths are accepted so credentials are never sent to another host. */
function assertSafePath(path) {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://')) {
    throw new ReferenceResolutionError(`Invalid path: ${path}`);
  }
}

/**
 * Executes a command against the target API, resolving references to previous steps.
 * Never throws: failures become `status: 0`. Returns `{ index, command, resolved, status, ok, data }`.
 */
export async function executeCommand(apiUrl, command, index, previousSteps) {
  try {
    const resolved = resolveReferences(command, previousSteps);
    assertSafePath(resolved.path);
    const res = await fetch(`${apiUrl}${resolved.path}`, {
      method: resolved.method,
      headers: { 'Content-Type': 'application/json', ...resolved.headers },
      body: hasBody(resolved.body) ? JSON.stringify(resolved.body) : undefined,
    });
    return { index, command, resolved, status: res.status, ok: res.ok, data: await readBody(res) };
  } catch (err) {
    return { index, command, resolved: command, status: 0, ok: false, data: { error: err.message } };
  }
}
