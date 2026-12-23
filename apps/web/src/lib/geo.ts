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
const METRES_PER_DEGREE = (Math.PI / 180) * EARTH_RADIUS_METRES;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function projectRelativeToPoint(
  point: Coordinate,
  target: Coordinate,
): {
  x: number;
  y: number;
} {
  const cosLat = Math.cos(toRadians(point.lat));

  return {
    x: (target.lng - point.lng) * cosLat * METRES_PER_DEGREE,
    y: (target.lat - point.lat) * METRES_PER_DEGREE,
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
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

// Shortest distance from a point to a route polyline in metres.
export function distanceToPolylineMetres(
  point: Coordinate,
  polyline: readonly Coordinate[],
): number {
  if (polyline.length === 0) {
    return Number.POSITIVE_INFINITY;
  }

  if (polyline.length === 1) {
    return distanceInMetres(point, polyline[0]);
  }

  let closest = Number.POSITIVE_INFINITY;

  for (let index = 0; index < polyline.length - 1; index += 1) {
    const start = projectRelativeToPoint(point, polyline[index]);
    const end = projectRelativeToPoint(point, polyline[index + 1]);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const progress = lengthSquared === 0
      ? 0
      : clamp01(
        -(start.x * dx + start.y * dy) / lengthSquared,
      );
    const closestX = start.x + dx * progress;
    const closestY = start.y + dy * progress;
    const distance = Math.hypot(closestX, closestY);

    if (distance < closest) {
      closest = distance;
    }
  }

  return closest;
}

// Total walking distance along a route polyline in metres.
export function polylineLengthMetres(
  polyline: readonly Coordinate[],
): number {
  let total = 0;

  for (let index = 0; index < polyline.length - 1; index += 1) {
    total += distanceInMetres(polyline[index], polyline[index + 1]);
  }

  return total;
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
