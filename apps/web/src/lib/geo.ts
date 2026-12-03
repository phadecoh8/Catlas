export type Coordinate = {
  lat: number;
  lng: number;
};

export type BuildingCoordinate = {
  id: string;
  lat: number | null;
  lng: number | null;
};

export type NearbyBuilding<T extends BuildingCoordinate> = T & {
  distanceMetres: number;
};

const EARTH_RADIUS_METRES = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

// Great-circle distance in metres between two coordinates.
export function distanceInMetres(
  from: Coordinate,
  to: Coordinate,
): number {
  const fromLat = toRadians(from.lat);
  const toLat = toRadians(to.lat);
  const latDelta = toRadians(to.lat - from.lat);
  const lngDelta = toRadians(to.lng - from.lng);

  const halfLat = Math.sin(latDelta / 2);
  const halfLng = Math.sin(lngDelta / 2);

  const a =
    halfLat * halfLat
    + Math.cos(fromLat) * Math.cos(toLat) * halfLng * halfLng;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METRES * c;
}

// Initial bearing in degrees from one coordinate to another.
// 0 is north, 90 is east, 180 is south, 270 is west.
export function bearingInDegrees(
  from: Coordinate,
  to: Coordinate,
): number {
  const fromLat = toRadians(from.lat);
  const toLat = toRadians(to.lat);
  const lngDelta = toRadians(to.lng - from.lng);

  const y = Math.sin(lngDelta) * Math.cos(toLat);
  const x =
    Math.cos(fromLat) * Math.sin(toLat)
    - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(lngDelta);

  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

// Drops buildings without coordinates and sorts the rest by distance.
export function sortNearbyBuildings<T extends BuildingCoordinate>(
  origin: Coordinate,
  buildings: readonly T[],
): Array<NearbyBuilding<T>> {
  const nearby: Array<NearbyBuilding<T>> = [];

  for (const building of buildings) {
    if (building.lat === null || building.lng === null) {
      continue;
    }

    nearby.push({
      ...building,
      distanceMetres: distanceInMetres(origin, {
        lat: building.lat,
        lng: building.lng,
      }),
    });
  }

  return nearby.sort((first, second) => {
    return first.distanceMetres - second.distanceMetres;
  });
}
