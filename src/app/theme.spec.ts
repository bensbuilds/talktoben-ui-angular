import { vi } from 'vitest';
import {
  THEME_BOOT_SCRIPT,
  THEME_MESSAGE_TYPE,
  THEME_STORAGE_KEY,
  applyThemeClass,
  clearThemeSearchParam,
  isThemeMessage,
  parseTheme,
  persistTheme,
  resolveActiveTheme,
  themeFromSearch,
  themeFromStorage,
  themeToggleLabel,
} from './theme';

describe('parseTheme', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['Light', null],
    ['', null],
    [null, null],
    [1, null],
  ] as const)('maps %j to %j', (input, expected) => {
    expect(parseTheme(input)).toBe(expected);
  });
});

describe('themeFromSearch', () => {
  it('reads theme from a query string', () => {
    expect(themeFromSearch('?for=seesaw&theme=light')).toBe('light');
    expect(themeFromSearch('theme=dark')).toBe('dark');
  });

  it('returns null when missing or invalid', () => {
    expect(themeFromSearch('')).toBeNull();
    expect(themeFromSearch('?theme=blue')).toBeNull();
  });
});

describe('resolveActiveTheme', () => {
  it('prefers the query string over storage', () => {
    expect(resolveActiveTheme('?theme=light', { getItem: () => 'dark' })).toBe('light');
  });

  it('falls back to storage when the query is absent', () => {
    expect(resolveActiveTheme('', { getItem: () => 'light' })).toBe('light');
  });
});

describe('clearThemeSearchParam', () => {
  it('removes theme and keeps other params', () => {
    const replaceState = vi.fn();
    clearThemeSearchParam(
      { pathname: '/', search: '?for=seesaw&theme=light', hash: '' },
      { replaceState },
    );
    expect(replaceState).toHaveBeenCalledWith(null, '', '/?for=seesaw');
  });

  it('accepts search without a leading question mark', () => {
    const replaceState = vi.fn();
    clearThemeSearchParam({ pathname: '/', search: 'theme=light', hash: '' }, { replaceState });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/');
  });

  it('uses the current window when the caller does not pass a location', () => {
    clearThemeSearchParam();
    expect(themeFromStorage()).toBeTypeOf('string');
    persistTheme('dark');
  });

  it('no-ops when theme is absent', () => {
    const replaceState = vi.fn();
    clearThemeSearchParam({ pathname: '/', search: '?for=seesaw', hash: '' }, { replaceState });
    expect(replaceState).not.toHaveBeenCalled();
  });
});

describe('themeFromStorage', () => {
  it('defaults to dark', () => {
    expect(themeFromStorage(null)).toBe('dark');
    expect(themeFromStorage({ getItem: () => null })).toBe('dark');
    expect(themeFromStorage({ getItem: () => 'light' })).toBe('light');
  });

  it('treats storage errors as dark', () => {
    expect(
      themeFromStorage({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe('dark');
  });
});

describe('applyThemeClass', () => {
  it('toggles dark and light classes', () => {
    const root = document.createElement('div');
    applyThemeClass('light', root);
    expect(root.classList.contains('light')).toBe(true);
    expect(root.classList.contains('dark')).toBe(false);
    applyThemeClass('dark', root);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
  });
});

describe('persistTheme', () => {
  it('stores the choice and sets the document class', () => {
    let stored = '';
    persistTheme('light', {
      setItem: (_key, value) => {
        stored = value;
      },
    });
    expect(stored).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('swallows storage write errors and still applies classes', () => {
    persistTheme('light', {
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(document.documentElement.classList.contains('light')).toBe(true);
  });
});

describe('isThemeMessage', () => {
  it('accepts a valid parent message', () => {
    expect(isThemeMessage({ type: THEME_MESSAGE_TYPE, theme: 'light' })).toBe(true);
  });

  it('rejects other payloads', () => {
    expect(isThemeMessage(null)).toBe(false);
    expect(isThemeMessage({ type: THEME_MESSAGE_TYPE, theme: 'nope' })).toBe(false);
    expect(isThemeMessage({ type: 'other', theme: 'dark' })).toBe(false);
  });
});

describe('themeToggleLabel', () => {
  it('names the control for the mode it will switch to', () => {
    expect(themeToggleLabel('dark')).toBe('Switch to light mode');
    expect(themeToggleLabel('light')).toBe('Switch to dark mode');
  });
});

describe('THEME_BOOT_SCRIPT', () => {
  it('mentions the storage key and theme query', () => {
    expect(THEME_BOOT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_BOOT_SCRIPT).toContain('theme');
  });
});
