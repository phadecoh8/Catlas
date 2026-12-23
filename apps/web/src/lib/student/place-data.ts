export type StudentBuilding = {
  id: string;
  name: string;
  description: string;
  photoUrl: string | null;
  lat: number | null;
  lng: number | null;
  openingHours: string;
};

export type StudentLocation = {
  id: string;
  buildingId: string;
  buildingName: string;
  name: string;
  category: string;
  description: string;
  photoUrl: string | null;
  lat: number | null;
  lng: number | null;
  openingHours: string;
  visitorAccessible: boolean;
};

export type StudentIndoorPlace = {
  id: string;
  buildingId: string;
  floor: string;
  name: string;
  type: string;
  description: string;
  photoUrl: string | null;
};

export type StudentPlace = {
  id: string;
  kind: 'building' | 'location';
  name: string;
  category: string;
  description: string;
  photoUrl: string | null;
  buildingId: string;
  buildingName: string;
  lat: number | null;
  lng: number | null;
  openingHours: string;
  visitorAccessible: boolean;
};

export type StudentPlaceDetail = {
  place: StudentPlace;
  building: StudentBuilding;
  locations: StudentLocation[];
  indoorPlaces: StudentIndoorPlace[];
};

export type StudentPlacesData = {
  buildings: StudentBuilding[];
  locations: StudentLocation[];
  indoorPlaces: StudentIndoorPlace[];
};

export type StudentPlaceTab = 'All' | 'Buildings' | 'Rooms';

export type PlaceCategorySummary = {
  name: string;
  count: number;
};

export function buildStudentPlaces(
  buildings: StudentBuilding[],
  locations: StudentLocation[],
): StudentPlace[] {
  const buildingsWithVisitorPlaces = new Set(
    locations
      .filter((location) => location.visitorAccessible)
      .map((location) => location.buildingId),
  );
  const buildingPlaces: StudentPlace[] = buildings.map((building) => {
    return {
      id: building.id,
      kind: 'building',
      name: building.name,
      category: 'Building',
      description: building.description,
      photoUrl: building.photoUrl,
      buildingId: building.id,
      buildingName: building.name,
      lat: building.lat,
      lng: building.lng,
      openingHours: building.openingHours,
      visitorAccessible: buildingsWithVisitorPlaces.has(building.id),
    };
  });
  const locationPlaces: StudentPlace[] = locations.map((location) => {
    return {
      id: location.id,
      kind: 'location',
      name: location.name,
      category: location.category,
      description: location.description,
      photoUrl: location.photoUrl,
      buildingId: location.buildingId,
      buildingName: location.buildingName,
      lat: location.lat,
      lng: location.lng,
      openingHours: location.openingHours,
      visitorAccessible: location.visitorAccessible,
    };
  });

  return [
    ...buildingPlaces,
    ...locationPlaces,
  ].sort((first, second) => {
    return first.name.localeCompare(second.name)
      || first.id.localeCompare(second.id);
  });
}

function matchesTab(place: StudentPlace, tab: StudentPlaceTab): boolean {
  if (tab === 'Buildings') {
    return place.kind === 'building';
  }

  if (tab === 'Rooms') {
    return place.kind === 'location';
  }

  return true;
}

export function filterStudentPlaces(
  places: readonly StudentPlace[],
  query: string,
  tab: StudentPlaceTab = 'All',
  category = '',
): StudentPlace[] {
  const normalizedQuery = query.trim()
    .toLowerCase();
  const normalizedCategory = category.trim()
    .toLowerCase();
  const tokens = normalizedQuery.split(/\s+/)
    .filter(Boolean);

  return places.filter((place) => {
    if (!matchesTab(place, tab)) {
      return false;
    }

    if (
      normalizedCategory
      && place.category.trim()
        .toLowerCase() !== normalizedCategory
    ) {
      return false;
    }

    if (tokens.length === 0) {
      return true;
    }

    const haystack = [
      place.name,
      place.category,
      place.buildingName,
      place.description,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export function groupCategories(
  locations: readonly StudentLocation[],
): PlaceCategorySummary[] {
  const categories = new Map<string, PlaceCategorySummary>();

  for (const location of locations) {
    const name = location.category.trim();

    if (!name) {
      continue;
    }

    const key = name.toLowerCase();
    const current = categories.get(key);

    if (current) {
      current.count += 1;
    } else {
      categories.set(key, {
        name,
        count: 1,
      });
    }
  }

  return Array.from(categories.values())
    .sort((first, second) => {
      return second.count - first.count
        || first.name.localeCompare(second.name);
    });
}

export function formatDistanceMetres(distanceMetres: number): string {
  if (distanceMetres < 1000) {
    return `${Math.round(distanceMetres)} m`;
  }

  return `${(distanceMetres / 1000).toFixed(1)} km`;
}

export function findLibraryPlace(
  places: readonly StudentPlace[],
): StudentPlace | null {
  return places.find((place) => {
    return /librar/i.test(place.name);
  }) ?? null;
}

export function placeDetails(place: StudentPlace): string {
  const parts = [
    place.category || (place.kind === 'building' ? 'Building' : 'Place'),
  ];

  if (
    place.kind === 'location'
    && place.buildingName
    && place.buildingName !== place.name
  ) {
    parts.push(place.buildingName);
  }

  return parts.join(' · ');
}
