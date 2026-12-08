/** Which API twin this page calls. */
export type ApiBackend = 'go' | 'python';

/** Go and Python origins for one build. An empty Python origin disables that twin. */
export interface ApiOrigins {
  go: string;
  python: string;
}

/**
 * Parse `?backend=go|python`. Invalid or missing values return null.
 * This page has one host, so the query selects the API. A leftover `lang`
 * parameter is ignored; only `backend` chooses the twin.
 */
export function apiBackendFromSearch(search: string): ApiBackend | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const raw = params.get('backend');
  return raw === 'go' || raw === 'python' ? raw : null;
}

/** Go, unless `?backend=python` and this build has a Python origin. */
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
