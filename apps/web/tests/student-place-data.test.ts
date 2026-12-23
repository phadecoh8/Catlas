import {
  beforeEach, describe, expect, it,
} from 'vitest';
import {
  buildStudentPlaces,
  filterStudentPlaces,
  findLibraryPlace,
  formatDistanceMetres,
  groupCategories,
  placeDetails,
  type StudentBuilding,
  type StudentLocation,
} from '@/lib/student/place-data';
import {
  addRecentSearch,
  readRecentSearches,
  writeRecentSearches,
} from '@/lib/student/recent-searches';
import {
  readBookmarkedPlaceIds,
  toggleBookmarkedPlaceId,
  writeBookmarkedPlaceIds,
} from '@/lib/student/bookmarks';

const buildingA: StudentBuilding = {
  id: 'building-a',
  name: 'Main Building',
  description: 'Central administration',
  photoUrl: null,
  lat: 7.806,
  lng: 5.495,
  openingHours: 'Mon-Fri 8am-4pm',
};

const buildingB: StudentBuilding = {
  id: 'building-b',
  name: 'Science Block',
  description: '',
  photoUrl: 'https://example.test/science.jpg',
  lat: null,
  lng: null,
  openingHours: '',
};

const locationA: StudentLocation = {
  id: 'location-a',
  buildingId: 'building-a',
  buildingName: 'Main Building',
  name: 'Central Library',
  category: 'Library',
  description: 'Reading rooms',
  photoUrl: null,
  lat: 7.806,
  lng: 5.495,
  openingHours: 'Mon-Fri 8am-4pm',
  visitorAccessible: true,
};

const locationB: StudentLocation = {
  id: 'location-b',
  buildingId: 'building-a',
  buildingName: 'Main Building',
  name: 'Exams Office',
  category: 'Office',
  description: 'Student records',
  photoUrl: null,
  lat: null,
  lng: null,
  openingHours: 'Mon-Fri 8am-4pm',
  visitorAccessible: false,
};

const locationC: StudentLocation = {
  id: 'location-c',
  buildingId: 'building-b',
  buildingName: 'Science Block',
  name: 'Physics Lab',
  category: 'Laboratory',
  description: 'Undergraduate physics',
  photoUrl: null,
  lat: 7.807,
  lng: 5.496,
  openingHours: '',
  visitorAccessible: false,
};

const places = buildStudentPlaces(
  [
    buildingB,
    buildingA,
  ],
  [
    locationB,
    locationC,
    locationA,
  ],
);

beforeEach(() => {
  window.localStorage.clear();
});

describe('student place helpers', () => {
  it('builds building and room places sorted by name', () => {
    expect(places.map((place) => {
      return place.name;
    })).toEqual([
      'Central Library',
      'Exams Office',
      'Main Building',
      'Physics Lab',
      'Science Block',
    ]);
    const main = places.find((place) => {
      return place.id === 'building-a';
    });
    const library = places.find((place) => {
      return place.id === 'location-a';
    });

    expect(main?.kind).toBe('building');
    expect(main?.category).toBe('Building');
    expect(main?.visitorAccessible).toBe(true);
    expect(library?.kind).toBe('location');
    expect(library?.category).toBe('Library');
    expect(library?.buildingName).toBe('Main Building');
  });

  it('filters places by query, tab and category', () => {
    expect(filterStudentPlaces(places, 'library')).toHaveLength(1);
    expect(filterStudentPlaces(places, 'science').map((place) => {
      return place.name;
    })).toEqual([
      'Physics Lab',
      'Science Block',
    ]);
    expect(filterStudentPlaces(places, '', 'Buildings')).toHaveLength(2);
    expect(filterStudentPlaces(places, '', 'Rooms')).toHaveLength(3);
    expect(filterStudentPlaces(places, '', 'All', 'Laboratory')
      .map((place) => {
        return place.name;
      })).toEqual([
      'Physics Lab',
    ]);
    expect(filterStudentPlaces(places, 'records')).toHaveLength(1);
    expect(filterStudentPlaces(places, 'reading exams')).toHaveLength(0);
  });

  it('groups real location categories by count', () => {
    const locations = [
      locationA,
      locationB,
      locationC,
      {
        ...locationB,
        id: 'location-d',
        name: 'Library Annex',
        category: 'library',
      },
      {
        ...locationB,
        id: 'location-e',
        category: '   ',
      },
    ];

    expect(groupCategories(locations)).toEqual([
      {
        name: 'Library',
        count: 2,
      },
      {
        name: 'Laboratory',
        count: 1,
      },
      {
        name: 'Office',
        count: 1,
      },
    ]);
  });

  it('formats distances and place details', () => {
    const libraryPlace = places.find((place) => {
      return place.id === 'location-a';
    });
    const officePlace = places.find((place) => {
      return place.id === 'location-b';
    });

    expect(formatDistanceMetres(42.4)).toBe('42 m');
    expect(formatDistanceMetres(1500)).toBe('1.5 km');
    expect(placeDetails({
      ...places[0],
      kind: 'building',
      category: 'Building',
      buildingName: 'Main Building',
    })).toBe('Building');
    expect(libraryPlace).toBeDefined();
    expect(placeDetails({
      ...libraryPlace!,
      buildingName: libraryPlace!.name,
    })).toBe('Library');
    expect(officePlace).toBeDefined();
    expect(placeDetails(officePlace!)).toBe('Office · Main Building');
  });

  it('finds a library place or returns null', () => {
    expect(findLibraryPlace(places)?.name).toBe('Central Library');
    expect(findLibraryPlace(places.filter((place) => {
      return place.kind === 'building';
    }))).toBeNull();
  });

  it('keeps local recent searches deduplicated and capped', () => {
    let recent: string[] = [];

    for (const term of [
      'library',
      'lab',
      'hall',
      'office',
      'cafe',
      'studio',
    ]) {
      recent = addRecentSearch(recent, term);
    }

    expect(recent).toEqual([
      'studio',
      'cafe',
      'office',
      'hall',
      'lab',
    ]);
    expect(addRecentSearch(recent, '  LAB ')[0]).toBe('LAB');
    expect(addRecentSearch(recent, '   ')).toEqual(recent);

    writeRecentSearches(recent);
    expect(readRecentSearches()).toEqual(recent);
  });

  it('saves bookmarks on this device only', () => {
    expect(readBookmarkedPlaceIds()).toEqual([]);

    const saved = toggleBookmarkedPlaceId([], 'location-a');

    expect(saved).toEqual([
      'location-a',
    ]);
    writeBookmarkedPlaceIds(saved);
    expect(readBookmarkedPlaceIds()).toEqual([
      'location-a',
    ]);
    expect(toggleBookmarkedPlaceId(saved, 'location-a')).toEqual([]);
  });
});
