import type {
  Polyline,
} from 'leaflet';
import type {
  Coordinate,
} from '@/lib/geo';

type LeafletModule = typeof import('leaflet');

export const ROUTE_TRAIL_COLOR = '#ef4444';

export function createRouteTrail(
  leaflet: LeafletModule,
  route: readonly Coordinate[],
): Polyline | null {
  if (route.length < 2) {
    return null;
  }

  return leaflet.polyline(
    route.map((coordinate) => {
      return [
        coordinate.lat,
        coordinate.lng,
      ];
    }),
    {
      color: ROUTE_TRAIL_COLOR,
      weight: 5,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    },
  );
}
