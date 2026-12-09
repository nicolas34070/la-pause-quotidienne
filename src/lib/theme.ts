export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'lpq:theme:v1';

const LEGACY_KEYS = [
  'calibre_theme_v1',
  'fourchette:theme:v1',
  'meridien:theme:v1',
  'timeliner:theme:v1',
] as const;

export function loadGlobalTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;

    for (const key of LEGACY_KEYS) {
      const legacy = window.localStorage.getItem(key);
      if (legacy === 'dark' || legacy === 'light') return legacy;
    }

    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function applyGlobalTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#131210' : '#f6f3ec');
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
