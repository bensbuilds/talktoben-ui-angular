/** TalkToBen color mode. Dark is the default. */
export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'talktoben-theme';

/** Theme saved in this browser, or dark when unset or storage is blocked. */
export function readStoredTheme(storage: Pick<Storage, 'getItem'> | null): Theme {
  try {
    return storage?.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** Persist the choice and set `dark` or `light` on the document element. */
export function applyTheme(theme: Theme, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(STORAGE_KEY, theme);
  } catch {
    /* private mode */
  }
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
}

/** Accessible name for the header control. */
export function themeToggleLabel(theme: Theme): string {
  return theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}
