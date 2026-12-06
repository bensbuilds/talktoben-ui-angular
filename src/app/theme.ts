/** TalkToBen color mode: dark (default) or light. */
export type Theme = 'dark' | 'light';

/** localStorage key for the visitor's preferred TalkToBen theme. */
export const THEME_STORAGE_KEY = 'talktoben-theme';

/** postMessage `type` parents (e.g. whoisben.dev) use to drive the embed theme. */
export const THEME_MESSAGE_TYPE = 'talktoben:set-theme';

/**
 * Normalize an unknown value to a Theme, or `null` when not `light`/`dark`.
 */
export function parseTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/**
 * Resolve theme from a query string (`theme=light|dark`), else null.
 */
export function themeFromSearch(search: string): Theme | null {
  const raw = new URLSearchParams(search.startsWith('?') ? search : `?${search}`).get('theme');
  return parseTheme(raw);
}

/**
 * Theme from localStorage; defaults to dark when unset or unavailable.
 */
export function themeFromStorage(storage?: Pick<Storage, 'getItem'> | null): Theme {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    return store?.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/**
 * Active theme: `?theme=` wins (host / Open full site), else localStorage.
 */
export function resolveActiveTheme(
  search: string,
  storage?: Pick<Storage, 'getItem'> | null,
): Theme {
  return themeFromSearch(search) ?? themeFromStorage(storage);
}

/**
 * Drop `theme` from the current URL without a navigation (after the visitor toggles).
 */
export function clearThemeSearchParam(
  loc?: Pick<Location, 'pathname' | 'search' | 'hash'> | null,
  historyApi?: Pick<History, 'replaceState'> | null,
): void {
  const locationRef = loc ?? (typeof window !== 'undefined' ? window.location : null);
  const historyRef = historyApi ?? (typeof window !== 'undefined' ? window.history : null);
  if (!locationRef || !historyRef) {
    return;
  }
  const params = new URLSearchParams(
    locationRef.search.startsWith('?') ? locationRef.search.slice(1) : locationRef.search,
  );
  if (!params.has('theme')) {
    return;
  }
  params.delete('theme');
  const qs = params.toString();
  historyRef.replaceState(
    null,
    '',
    `${locationRef.pathname}${qs ? `?${qs}` : ''}${locationRef.hash}`,
  );
}

/**
 * Apply `dark` / `light` classes on a document element (no persistence).
 */
export function applyThemeClass(theme: Theme, root: Element = document.documentElement): void {
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
}

/**
 * Persist the visitor theme preference (full site toggle), then apply classes.
 */
export function persistTheme(theme: Theme, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    store?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode */
  }
  if (typeof document !== 'undefined') {
    applyThemeClass(theme);
  }
}

/**
 * Inline boot script: prefer `?theme=`, else localStorage, before first paint.
 * Safe to inject as a blocking `<script>` in `<head>`.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).get("theme");var t=(q==="light"||q==="dark")?q:(localStorage.getItem("${THEME_STORAGE_KEY}")==="light"?"light":"dark");var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.classList.toggle("light",t==="light");}catch(e){}})();`;

/**
 * Whether a postMessage payload is a valid embed theme command.
 */
export function isThemeMessage(
  data: unknown,
): data is { type: typeof THEME_MESSAGE_TYPE; theme: Theme } {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const record = data as Record<string, unknown>;
  return record['type'] === THEME_MESSAGE_TYPE && parseTheme(record['theme']) !== null;
}

/** Accessible name for the header control. */
export function themeToggleLabel(theme: Theme): string {
  return theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}
