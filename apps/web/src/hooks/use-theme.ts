'use client';

import {
  createContext,
  useContext,
} from 'react';
import {
  flushSync,
} from 'react-dom';
import {
  appThemes,
  themeStorageKey,
  type AppTheme,
} from '@/lib/theme';

export {
  appThemes,
  themeStorageKey,
};

export type {
  AppTheme,
};

export type ThemeContextValue = {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }

  return context;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

export function useAppTheme() {
  const {
    theme, setTheme,
  } = useTheme();

  function setAppTheme(nextTheme: AppTheme) {
    const transitionDocument = document as ViewTransitionDocument;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    function applyThemeUpdate() {
      flushSync(() => {
        setTheme(nextTheme);
      });
    }

    if (!transitionDocument.startViewTransition || prefersReducedMotion) {
      applyThemeUpdate();
      return;
    }

    transitionDocument.startViewTransition(applyThemeUpdate);
  }

  function toggleTheme() {
    const currentIndex = appThemes.indexOf(theme);
    const nextIndex = (currentIndex + 1) % appThemes.length;

    setAppTheme(appThemes[nextIndex]);
  }

  return {
    theme,
    setAppTheme,
    toggleTheme,
  };
}
