'use client';

import Link from 'next/link';
import {
  ChevronRight,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import {
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  useRef,
  useState,
} from 'react';
import {
  useAppTheme,
  type AppTheme,
} from '@/hooks/use-theme';

const themeOptions: {
  Icon: LucideIcon;
  label: string;
  theme: AppTheme;
}[] = [
  {
    Icon: Sun,
    label: 'Light',
    theme: 'sepia',
  },
  {
    Icon: Moon,
    label: 'Dark',
    theme: 'midnight',
  },
];

const themeLabels: Record<AppTheme, string> = {
  sepia: 'Light',
  midnight: 'Dark',
};

type ThemeToggleProps = {
  variant?: 'icon' | 'settings';
};

export function ThemeToggle({
  variant = 'icon',
}: ThemeToggleProps) {
  const {
    theme,
    setAppTheme,
  } = useAppTheme();

  if (variant === 'settings') {
    const ThemeIcon = theme === 'sepia' ? Sun : Moon;

    return (
      <Link
        className="settings-link-row theme-settings-link"
        href="/settings/theme"
      >
        <span className="preference-icon purple">
          <ThemeIcon aria-hidden="true" />
        </span>
        <span className="preference-copy">
          <strong>Theme</strong>
          <span>{themeLabels[theme]}</span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="settings-chevron"
        />
      </Link>
    );
  }

  return (
    <ThemeChoiceControl
      idPrefix="header-theme"
      onSelectTheme={setAppTheme}
      theme={theme}
      variant="header"
    />
  );
}

type ThemeChoiceControlProps = {
  idPrefix: string;
  onSelectTheme: (theme: AppTheme) => void;
  theme: AppTheme;
  variant: 'header' | 'settings';
};

function ThemeChoiceControl({
  idPrefix,
  onSelectTheme,
  theme,
  variant,
}: ThemeChoiceControlProps) {
  const prefersReducedMotion = useReducedMotion();
  const [pendingTheme, setPendingTheme] = useState<AppTheme | null>(null);
  const pendingThemeRef = useRef<AppTheme | null>(null);
  const activeTheme = pendingTheme ?? theme;
  const transition = prefersReducedMotion
    ? {
      duration: 0,
    }
    : {
      layout: {
        type: 'spring' as const,
        stiffness: 125,
        damping: 18,
        mass: 1.2,
      },
      scaleX: {
        duration: 0.95,
        ease: 'easeInOut' as const,
        times: [0, 0.34, 0.72, 1],
      },
      scaleY: {
        duration: 0.95,
        ease: 'easeInOut' as const,
        times: [0, 0.34, 0.72, 1],
      },
    };

  function chooseTheme(nextTheme: AppTheme) {
    if (nextTheme === activeTheme) {
      return;
    }

    if (prefersReducedMotion) {
      onSelectTheme(nextTheme);
      return;
    }

    pendingThemeRef.current = nextTheme;
    setPendingTheme(nextTheme);
  }

  function applyPendingTheme() {
    const nextTheme = pendingThemeRef.current;

    if (!nextTheme) {
      return;
    }

    pendingThemeRef.current = null;
    setPendingTheme(null);
    onSelectTheme(nextTheme);
  }

  return (
    <fieldset
      aria-label="Choose color theme"
      className={`theme-glass-control theme-glass-${variant}`}
    >
      <legend className="sr-only">Choose color theme</legend>
      {themeOptions.map((option) => {
        const isSelected = activeTheme === option.theme;
        const inputId = `${idPrefix}-${option.theme}`;

        return (
          <label
            className={`theme-glass-option${
              isSelected ? ' is-selected' : ''
            }`}
            key={option.theme}
          >
            <input
              aria-label={option.label}
              checked={isSelected}
              id={inputId}
              name={idPrefix}
              onChange={() => chooseTheme(option.theme)}
              type="radio"
              value={option.theme}
            />
            {isSelected ? (
              <motion.span
                aria-hidden="true"
                animate={{
                  scaleX: [1, 1.22, 0.8, 1],
                  scaleY: [1, 0.9, 1.08, 1],
                }}
                className="theme-glass-indicator"
                key={activeTheme}
                layoutId={`theme-glass-indicator-${idPrefix}`}
                onAnimationComplete={applyPendingTheme}
                transition={transition}
              />
            ) : null}
            <option.Icon
              aria-hidden="true"
              className="theme-glass-icon"
            />
          </label>
        );
      })}
    </fieldset>
  );
}

export function ThemeChoices({
  idPrefix,
}: {
  idPrefix: string;
}) {
  const {
    theme,
    setAppTheme,
  } = useAppTheme();

  return (
    <ThemeChoiceControl
      idPrefix={idPrefix}
      onSelectTheme={setAppTheme}
      theme={theme}
      variant="settings"
    />
  );
}
