import { parsePath, REFERENCE_PATTERNS } from './references';

const { REF, WHOLE_REF } = REFERENCE_PATTERNS;

/** Python expression that reads a field from the response of step N. */
function refExpression(index, path) {
  const keys = parsePath(path).map((k) => (typeof k === 'number' ? `[${k}]` : `[${JSON.stringify(k)}]`));
  return `r${index}.json()${keys.join('')}`;
}

/** Converts a string with (or without) references into a Python literal. */
function pyString(value) {
  const whole = value.match(WHOLE_REF);
  if (whole) return refExpression(whole[1], whole[2]);
  if (value.search(REF) < 0) return JSON.stringify(value);
  const parts = value.split(REF);
  // split with 2 capture groups: [text, index, path, text, index, path, ...]
  let out = '';
  for (let i = 0; i < parts.length; i += 3) {
    out += parts[i]
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/[{}]/g, (c) => c + c);
    if (i + 1 < parts.length) out += `{${refExpression(parts[i + 1], parts[i + 2]).replace(/"/g, "'")}}`;
  }
  return `f"${out}"`;
}

export function toPython(value, indent = 0) {
  const pad = '    '.repeat(indent + 1);
  const end = '    '.repeat(indent);
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return pyString(value);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return `[\n${value.map((v) => `${pad}${toPython(v, indent + 1)},`).join('\n')}\n${end}]`;
  }
  const entries = Object.entries(value);
  if (!entries.length) return '{}';
  return `{\n${entries.map(([k, v]) => `${pad}${JSON.stringify(k)}: ${toPython(v, indent + 1)},`).join('\n')}\n${end}}`;
}

const hasContent = (v) => v != null && Object.keys(v).length > 0;

function stepCode(step) {
  const { index, command, status } = step;
  const args = [`"${command.method}"`, toPython(command.path)];
  if (hasContent(command.headers)) args.push(`headers=${toPython(command.headers, 1)}`);
  if (hasContent(command.body)) args.push(`json=${toPython(command.body, 1)}`);
  const call = `client.request(${args.join(', ')})`;
  return [`    # Step ${index}: ${command.method} ${command.path}`, `    r${index} = ${call}`, `    assert r${index}.status_code == ${status}`].join('\n');
}

/**
 * Generates a pytest + httpx test from the executed steps.
 * Only exports steps that reached the API (status > 0).
 */
export function exportPytest(steps, baseUrl) {
  const executed = steps.filter((s) => s.status > 0);
  if (!executed.length) return '';
  return `import httpx
import pytest

BASE_URL = ${JSON.stringify(baseUrl)}


@pytest.fixture(scope="module")
def client():
    with httpx.Client(base_url=BASE_URL, timeout=10) as c:
        yield c


def test_flow_generated_by_agent(client):
${executed.map(stepCode).join('\n\n')}
`;
}

export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/x-python' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
