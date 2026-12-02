const STORAGE_KEY = 'apiUrl';

/** Strips `/openapi.json` and trailing slashes, leaving only the API base URL. */
export function normalizeApiUrl(raw) {
  return raw.trim().replace(/\/openapi\.json$/, '').replace(/\/+$/, '');
}

export function isValidApiUrl(raw) {
  try {
    const { protocol } = new URL(raw);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export function setApiUrl(url) {
  sessionStorage.setItem(STORAGE_KEY, normalizeApiUrl(url));
}

export function getApiUrl() {
  return sessionStorage.getItem(STORAGE_KEY);
}

export function clearApiUrl() {
  sessionStorage.removeItem(STORAGE_KEY);
}
