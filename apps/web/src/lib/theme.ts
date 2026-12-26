export type AppTheme =
  | 'sepia'
  | 'midnight';

export const appThemes: AppTheme[] = [
  'sepia',
  'midnight',
];

export const themeStorageKey = 'catlas-theme';

export function normalizeTheme(value: string | null): AppTheme {
  if (value === 'light' || value === 'sepia') {
    return 'sepia';
  }

  if (value === 'midnight') {
    return 'midnight';
  }

  return 'midnight';
}

export const themeInitScript = `(() => {
  try {
    const allowed = ${JSON.stringify(appThemes)};
    const stored = localStorage.getItem(${JSON.stringify(themeStorageKey)});
    const normalized = stored === 'light' ? 'sepia' : stored;
    const theme = allowed.includes(normalized) ? normalized : 'midnight';
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    document.documentElement.setAttribute('data-theme', 'midnight');
  }
})();`;
