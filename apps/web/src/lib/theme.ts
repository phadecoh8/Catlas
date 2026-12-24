export type AppTheme =
  | 'dark'
  | 'sepia'
  | 'amoled'
  | 'midnight'
  | 'galaxy';

export const appThemes: AppTheme[] = [
  'dark',
  'sepia',
  'amoled',
  'midnight',
  'galaxy',
];

export const themeStorageKey = 'catlas-theme';

export function normalizeTheme(value: string | null): AppTheme {
  if (value === 'light') {
    return 'sepia';
  }

  if (value && appThemes.includes(value as AppTheme)) {
    return value as AppTheme;
  }

  return 'dark';
}

export const themeInitScript = `(() => {
  try {
    const allowed = ${JSON.stringify(appThemes)};
    const stored = localStorage.getItem(${JSON.stringify(themeStorageKey)});
    const normalized = stored === 'light' ? 'sepia' : stored;
    const theme = allowed.includes(normalized) ? normalized : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();`;
