function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredStringArray(key: string): string[] {
  const storage = getLocalStorage();

  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(key);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((value): value is string => {
      return typeof value === 'string' && value.trim().length > 0;
    });
  } catch {
    return [];
  }
}

export function writeStoredStringArray(
  key: string,
  values: readonly string[],
): void {
  const storage = getLocalStorage();

  if (!storage) {
    return;
  }

  try {
    storage.setItem(key, JSON.stringify(values));
  } catch {
    return;
  }
}
