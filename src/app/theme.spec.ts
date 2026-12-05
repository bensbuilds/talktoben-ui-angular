import { applyTheme, readStoredTheme, themeToggleLabel } from './theme';

describe('theme', () => {
  it('defaults to dark', () => {
    expect(readStoredTheme(null)).toBe('dark');
    expect(readStoredTheme({ getItem: () => null })).toBe('dark');
    expect(readStoredTheme({ getItem: () => 'light' })).toBe('light');
  });

  it('names the control for the mode it will switch to', () => {
    expect(themeToggleLabel('dark')).toBe('Switch to light mode');
    expect(themeToggleLabel('light')).toBe('Switch to dark mode');
  });

  it('stores the choice and sets the document class', () => {
    let stored = '';
    applyTheme('light', {
      setItem: (_key, value) => {
        stored = value;
      },
    });
    expect(stored).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
