export const LOW_DATA_STORAGE_KEY = 'catlas:low-data';

type ConnectionLike = {
  saveData?: boolean;
  effectiveType?: string;
};

export type ConnectionInfo = {
  saveData: boolean;
  effectiveType: string;
  isSlow: boolean;
};

let fallbackPreference: boolean | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getConnectionInfo(): ConnectionInfo {
  if (typeof navigator === 'undefined') {
    return {
      saveData: false,
      effectiveType: '',
      isSlow: false,
    };
  }

  const connection = (navigator as Navigator & {
    connection?: ConnectionLike;
  }).connection;
  const effectiveType = connection?.effectiveType?.trim() ?? '';

  return {
    saveData: connection?.saveData === true,
    effectiveType,
    isSlow: effectiveType === 'slow-2g' || effectiveType === '2g',
  };
}

export function readLowDataPreference(): boolean | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(LOW_DATA_STORAGE_KEY);

    if (stored === 'true') {
      return true;
    }

    if (stored === 'false') {
      return false;
    }

    return null;
  } catch {
    return fallbackPreference;
  }
}

export function getLowDataSnapshot(): boolean {
  const stored = readLowDataPreference();

  if (stored !== null) {
    return stored;
  }

  return getConnectionInfo().saveData;
}

export function getServerLowDataSnapshot(): boolean {
  return false;
}

export function getSlowConnectionSnapshot(): boolean {
  return getConnectionInfo().isSlow;
}

export function getServerSlowConnectionSnapshot(): boolean {
  return false;
}

export function setLowDataEnabled(enabled: boolean): void {
  fallbackPreference = enabled;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        LOW_DATA_STORAGE_KEY,
        enabled ? 'true' : 'false',
      );
    } catch {
      // The module fallback keeps the toggle working for this page.
    }
  }

  notifyListeners();
}

export function subscribeLowData(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOW_DATA_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}
