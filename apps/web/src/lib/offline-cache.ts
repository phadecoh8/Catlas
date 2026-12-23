import type {
  StudentPlaceDetail,
} from '@/lib/student/place-data';

export const OFFLINE_PLACES_STORAGE_KEY = 'catlas:offline-places';

export const MAX_OFFLINE_PLACES = 30;

export type OfflinePlaceRecord = {
  savedAt: number;
  detail: StudentPlaceDetail;
};

type OfflinePlaceStore = Record<string, OfflinePlaceRecord>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOfflinePlaceDetail(value: unknown): value is StudentPlaceDetail {
  if (!isRecord(value)) {
    return false;
  }

  const place = value.place;

  return isRecord(place)
    && typeof place.id === 'string'
    && typeof place.name === 'string'
    && isRecord(value.building)
    && typeof value.building.name === 'string'
    && Array.isArray(value.locations)
    && Array.isArray(value.indoorPlaces);
}

function readStore(): OfflinePlaceStore {
  if (typeof window === 'undefined') {
    return {
    };
  }

  try {
    const raw = window.localStorage.getItem(OFFLINE_PLACES_STORAGE_KEY);

    if (!raw) {
      return {
      };
    }

    const parsed: unknown = JSON.parse(raw);

    if (!isRecord(parsed)) {
      return {
      };
    }

    const store: OfflinePlaceStore = {
    };

    for (const [placeId, record] of Object.entries(parsed)) {
      if (
        !isRecord(record)
        || typeof record.savedAt !== 'number'
        || !isOfflinePlaceDetail(record.detail)
      ) {
        continue;
      }

      store[placeId] = {
        savedAt: record.savedAt,
        detail: record.detail,
      };
    }

    return store;
  } catch {
    return {
    };
  }
}

function writeStore(store: OfflinePlaceStore): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    window.localStorage.setItem(
      OFFLINE_PLACES_STORAGE_KEY,
      JSON.stringify(store),
    );

    return true;
  } catch {
    return false;
  }
}

function trimStore(store: OfflinePlaceStore): void {
  const entries = Object.entries(store);

  if (entries.length <= MAX_OFFLINE_PLACES) {
    return;
  }

  entries.sort((first, second) => {
    return first[1].savedAt - second[1].savedAt;
  });

  const removeCount = entries.length - MAX_OFFLINE_PLACES;

  for (let index = 0; index < removeCount; index += 1) {
    delete store[entries[index][0]];
  }
}

export function saveOfflinePlace(detail: StudentPlaceDetail): boolean {
  const store = readStore();

  store[detail.place.id] = {
    savedAt: Date.now(),
    detail,
  };
  trimStore(store);

  return writeStore(store);
}

export function readOfflinePlace(
  placeId: string,
): StudentPlaceDetail | null {
  const record = readStore()[placeId];

  if (!record) {
    return null;
  }

  return record.detail;
}

export function listOfflinePlaces(): StudentPlaceDetail[] {
  return Object.values(readStore())
    .sort((first, second) => {
      return second.savedAt - first.savedAt;
    })
    .map((record) => {
      return record.detail;
    });
}

export function removeOfflinePlace(placeId: string): void {
  const store = readStore();

  if (!store[placeId]) {
    return;
  }

  delete store[placeId];
  writeStore(store);
}

export function clearOfflinePlaces(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(OFFLINE_PLACES_STORAGE_KEY);
  } catch {
    // Clearing device storage is best effort.
  }
}
