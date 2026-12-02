/**
 * References like `{{N.field.sub[0]}}` point to the response body of step N.
 * They enable flows such as login -> use the token, without the secret passing through the LLM.
 */
const REF = /\{\{\s*(\d+)\.([\w.[\]-]+)\s*\}\}/g;
const WHOLE_REF = /^\{\{\s*(\d+)\.([\w.[\]-]+)\s*\}\}$/;

export class ReferenceResolutionError extends Error {}

export function parsePath(path) {
  return [...path.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((m) => (m[2] !== undefined ? Number(m[2]) : m[1]));
}

function lookup(steps, index, path) {
  const step = steps.find((s) => s.index === Number(index));
  if (!step) throw new ReferenceResolutionError(`Step ${index} has not been executed yet`);
  let value = step.data;
  for (const key of parsePath(path)) {
    if (value == null || typeof value !== 'object' || !(key in value)) {
      throw new ReferenceResolutionError(`Reference {{${index}.${path}}} does not exist in the response of step ${index}`);
    }
    value = value[key];
  }
  return value;
}

export const hasReferences = (value) => JSON.stringify(value ?? null).includes('{{');

/** Replaces references in any JSON structure. A single reference keeps the value type. */
export function resolveReferences(value, steps) {
  if (typeof value === 'string') {
    const whole = value.match(WHOLE_REF);
    if (whole) return lookup(steps, whole[1], whole[2]);
    return value.replace(REF, (_, index, path) => String(lookup(steps, index, path)));
  }
  if (Array.isArray(value)) return value.map((item) => resolveReferences(item, steps));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveReferences(v, steps)]));
  }
  return value;
}

export const REFERENCE_PATTERNS = { REF, WHOLE_REF };
