import {
  distanceInMetres,
  type Coordinate,
} from '@/lib/geo';
import {
  CAMPUS_REFERENCE_COORDINATE,
} from '@/lib/osm-map';
import type {
  StudentPlace,
} from './place-data';

export const MAX_CAMPUS_USER_DISTANCE_METRES = 25_000;

export type CampusPin = {
  id: string;
  placeId: string;
  placeIds: string[];
  name: string;
  names: string[];
  kind: StudentPlace['kind'];
  coordinate: Coordinate;
  place: StudentPlace;
};

export function validPlaceCoordinate(place: {
  lat: number | null;
  lng: number | null;
}): Coordinate | null {
  if (
    place.lat === null
    || place.lng === null
    || !Number.isFinite(place.lat)
    || !Number.isFinite(place.lng)
    || place.lat < -90
    || place.lat > 90
    || place.lng < -180
    || place.lng > 180
  ) {
    return null;
  }

  return {
    lat: place.lat,
    lng: place.lng,
  };
}

function coordinateKey(coordinate: Coordinate): string {
  return `${coordinate.lat.toFixed(6)},${coordinate.lng.toFixed(6)}`;
}

export function buildCampusPins(
  places: readonly StudentPlace[],
): CampusPin[] {
  const orderedPlaces = [...places].sort((first, second) => {
    const firstRank = first.kind === 'building' ? 0 : 1;
    const secondRank = second.kind === 'building' ? 0 : 1;

    return firstRank - secondRank
      || first.name.localeCompare(second.name)
      || first.id.localeCompare(second.id);
  });
  const pinsByCoordinate = new Map<string, CampusPin>();

  for (const place of orderedPlaces) {
    const coordinate = validPlaceCoordinate(place);

    if (!coordinate) {
      continue;
    }

    const key = coordinateKey(coordinate);
    const existing = pinsByCoordinate.get(key);

    if (existing) {
      existing.placeIds.push(place.id);

      const trimmedName = place.name.trim();

      if (
        trimmedName
        && !existing.names.some((name) => {
          return name.toLowerCase() === trimmedName.toLowerCase();
        })
      ) {
        existing.names.push(trimmedName);
      }

      continue;
    }

    const trimmedName = place.name.trim() || 'Campus place';

    pinsByCoordinate.set(key, {
      id: place.id,
      placeId: place.id,
      placeIds: [
        place.id,
      ],
      name: trimmedName,
      names: [
        trimmedName,
      ],
      kind: place.kind,
      coordinate,
      place,
    });
  }

  return Array.from(pinsByCoordinate.values());
}

export function isUserNearCampus(
  userLocation: Coordinate | null,
  pins: readonly CampusPin[],
): boolean {
  if (!userLocation || pins.length === 0) {
    return false;
  }

  return pins.some((pin) => {
    return distanceInMetres(userLocation, pin.coordinate)
      <= MAX_CAMPUS_USER_DISTANCE_METRES;
  });
}

export function buildCampusFitCoordinates(
  pins: readonly CampusPin[],
  userLocation: Coordinate | null,
): Coordinate[] {
  const coordinates = pins.map((pin) => {
    return pin.coordinate;
  });

  if (isUserNearCampus(userLocation, pins) && userLocation) {
    coordinates.push(userLocation);
  }

  return coordinates;
}

export function getCampusMapInitialCenter(
  pins: readonly CampusPin[],
): Coordinate {
  return pins[0]?.coordinate ?? {
    lat: CAMPUS_REFERENCE_COORDINATE.lat,
    lng: CAMPUS_REFERENCE_COORDINATE.lng,
  };
}
