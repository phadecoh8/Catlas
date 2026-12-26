'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  normalizeTheme,
  themeStorageKey,
  type AppTheme,
} from '@/lib/theme';
import {
  ThemeContext,
} from '@/hooks/use-theme';

function applyTheme(theme: AppTheme) {
  document.documentElement.setAttribute('data-theme', theme);
}

function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [theme, setThemeState] = useState<AppTheme>('midnight');

  const setTheme = useCallback((nextTheme: AppTheme) => {
    setThemeState(nextTheme);
    applyTheme(nextTheme);

    try {
      window.localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      // Theme selection still works for this page if storage is unavailable.
    }
  }, []);

  useEffect(() => {
    let stored: string | null = null;

    try {
      stored = window.localStorage.getItem(themeStorageKey);
    } catch {
      stored = null;
    }

    const initialTheme = normalizeTheme(stored);
    setThemeState(initialTheme);
    applyTheme(initialTheme);

    if (stored && stored !== initialTheme) {
      try {
        window.localStorage.setItem(themeStorageKey, initialTheme);
      } catch {
        // Ignore storage failures during theme migration.
      }
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== themeStorageKey) {
        return;
      }

      const syncedTheme = normalizeTheme(event.newValue);
      setThemeState(syncedTheme);
      applyTheme(syncedTheme);
    }

    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const value = useMemo(() => {
    return {
      theme,
      setTheme,
    };
  }, [setTheme, theme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function Providers({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ThemeProvider>
      {children}
    </ThemeProvider>
  );
}
