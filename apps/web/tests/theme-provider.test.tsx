import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  Providers,
} from '@/app/providers';
import {
  normalizeTheme,
  themeInitScript,
  themeStorageKey,
} from '@/lib/theme';
import {
  useAppTheme,
} from '@/hooks/use-theme';

function ThemeProbe() {
  const {
    theme, setAppTheme,
  } = useAppTheme();

  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <button
        onClick={() => setAppTheme('sepia')}
        type="button"
      >
        Set Light
      </button>
    </div>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
    matches: true,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('theme utilities', () => {
  it('normalizes stored theme values', () => {
    expect(normalizeTheme('light')).toBe('sepia');
    expect(normalizeTheme('midnight')).toBe('midnight');
    expect(normalizeTheme('unknown')).toBe('midnight');
    expect(normalizeTheme(null)).toBe('midnight');
  });

  it('applies the stored theme before hydration', () => {
    window.localStorage.setItem(themeStorageKey, 'sepia');

    new Function(themeInitScript)();

    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('sepia');
  });
});

describe('theme provider', () => {
  it('migrates a removed theme to midnight', async () => {
    window.localStorage.setItem(themeStorageKey, 'galaxy');

    const {
      container,
    } = render(
      <Providers>
        <ThemeProbe />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('midnight');
    });

    expect(container.querySelector('script')).toBeNull();
    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('midnight');
    expect(window.localStorage.getItem(themeStorageKey)).toBe('midnight');
  });

  it('migrates the legacy light theme to sepia', async () => {
    window.localStorage.setItem(themeStorageKey, 'light');

    render(
      <Providers>
        <ThemeProbe />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('sepia');
    });

    expect(window.localStorage.getItem(themeStorageKey)).toBe('sepia');
    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('sepia');
  });

  it('saves and applies a selected theme', async () => {
    render(
      <Providers>
        <ThemeProbe />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('midnight');
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Set Light',
    }));

    expect(screen.getByTestId('theme').textContent).toBe('sepia');
    expect(window.localStorage.getItem(themeStorageKey)).toBe('sepia');
    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('sepia');
  });

  it('syncs the theme when another tab changes storage', async () => {
    render(
      <Providers>
        <ThemeProbe />
      </Providers>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('midnight');
    });

    fireEvent(
      window,
      new StorageEvent('storage', {
        key: themeStorageKey,
        newValue: 'midnight',
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('theme').textContent).toBe('midnight');
    });

    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('midnight');
  });
});
