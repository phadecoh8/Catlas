import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  OFFLINE_PLACES_STORAGE_KEY,
  clearOfflinePlaces,
  listOfflinePlaces,
  readOfflinePlace,
  removeOfflinePlace,
  saveOfflinePlace,
} from '@/lib/offline-cache';
import type {
  StudentPlaceDetail,
} from '@/lib/student/place-data';

function detailFor(
  id: string,
  name: string,
  description: string,
): StudentPlaceDetail {
  return {
    place: {
      id,
      kind: 'building',
      name,
      category: 'Building',
      description,
      photoUrl: null,
      buildingId: id,
      buildingName: name,
      lat: 7.806,
      lng: 5.495,
      openingHours: 'Mon-Fri 8am-4pm',
      visitorAccessible: true,
    },
    building: {
      id,
      name,
      description,
      photoUrl: null,
      lat: 7.806,
      lng: 5.495,
      openingHours: 'Mon-Fri 8am-4pm',
    },
    locations: [],
    indoorPlaces: [],
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('offline cache', () => {
  it('keeps the last viewed place available offline', () => {
    const detail = detailFor(
      'building-main',
      'Main Building',
      'Central campus building',
    );

    expect(saveOfflinePlace(detail)).toBe(true);
    expect(readOfflinePlace('building-main')?.place.name).toBe(
      'Main Building',
    );
    expect(listOfflinePlaces().map((saved) => {
      return saved.place.id;
    })).toEqual([
      'building-main',
    ]);
  });

  it('serves the cached place when the network is gone', () => {
    const detail = detailFor(
      'building-library',
      'Central Library',
      'Reading rooms',
    );

    saveOfflinePlace(detail);

    const saved = readOfflinePlace('building-library');

    expect(saved).toEqual(detail);
    expect(saved?.building.lat).toBe(7.806);
  });

  it('drops a cached place when the student clears it', () => {
    saveOfflinePlace(detailFor(
      'building-main',
      'Main Building',
      'Central campus building',
    ));
    saveOfflinePlace(detailFor(
      'building-library',
      'Central Library',
      'Reading rooms',
    ));

    removeOfflinePlace('building-main');

    expect(readOfflinePlace('building-main')).toBeNull();
    expect(readOfflinePlace('building-library')?.place.name).toBe(
      'Central Library',
    );

    clearOfflinePlaces();

    expect(listOfflinePlaces()).toEqual([]);
  });

  it('overwrites an older saved place with fresh details', () => {
    saveOfflinePlace(detailFor(
      'building-main',
      'Main Building',
      'Old description',
    ));
    saveOfflinePlace(detailFor(
      'building-main',
      'Main Building',
      'Fresh description',
    ));

    expect(listOfflinePlaces()).toHaveLength(1);
    expect(readOfflinePlace('building-main')?.place.description).toBe(
      'Fresh description',
    );
  });

  it('ignores corrupted stored data', () => {
    window.localStorage.setItem(OFFLINE_PLACES_STORAGE_KEY, '{not json');

    expect(readOfflinePlace('building-main')).toBeNull();
    expect(listOfflinePlaces()).toEqual([]);
  });
});
