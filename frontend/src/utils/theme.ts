export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'portfolio-theme';

export function isValidTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

export function getInitialTheme(): Theme {
  if (typeof document !== 'undefined') {
    const attrTheme = document.documentElement.getAttribute('data-theme');
    if (isValidTheme(attrTheme)) {
      return attrTheme;
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidTheme(storedTheme)) {
        return storedTheme;
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }

    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  }

  return 'light';
}

export function applyTheme(theme: Theme, persist = true): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }

  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }
}
