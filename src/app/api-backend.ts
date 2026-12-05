/** Which API twin this page calls. */
export type ApiBackend = 'go' | 'python';

/** Go and Python origins for one build. An empty Python origin disables that twin. */
export interface ApiOrigins {
  go: string;
  python: string;
}

/**
 * Parse `?lang=go|python`. Invalid or missing values stay on the Go API.
 * This page has one host, so the query selects the API instead of redirecting
 * to python.talktoben.ai (that host is the Next.js client).
 */
export function apiBackendFromSearch(search: string): ApiBackend | null {
  const raw = new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get('lang');
  return raw === 'go' || raw === 'python' ? raw : null;
}

/** Go, unless `?lang=python` and this build has a Python origin. */
export function resolveApiBackend(search: string, pythonBase: string): ApiBackend {
  const requested = apiBackendFromSearch(search);
  if (requested === 'python' && pythonBase.trim() !== '') {
    return 'python';
  }
  return 'go';
}

/** Origin for `backend`, without a trailing slash. */
export function apiBaseFor(backend: ApiBackend, origins: ApiOrigins): string {
  const base = backend === 'python' ? origins.python : origins.go;
  return base.trim().replace(/\/$/, '');
}
