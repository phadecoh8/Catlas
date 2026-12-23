import {
  Route as RouteIcon,
} from 'lucide-react';

export function formatRouteDistance(distanceMetres: number): string {
  if (!Number.isFinite(distanceMetres) || distanceMetres < 0) {
    return '0.00 km';
  }

  if (distanceMetres < 1000) {
    return `${(distanceMetres / 1000).toFixed(2)} km`;
  }

  return `${(distanceMetres / 1000).toFixed(1)} km`;
}

export function DistanceBadge({
  distanceMetres,
  mode = 'route',
}: {
  distanceMetres: number;
  mode?: 'route' | 'straight';
}) {
  return (
    <span
      aria-live="polite"
      className="distance-badge"
      data-mode={mode}
    >
      <RouteIcon aria-hidden="true" />
      {formatRouteDistance(distanceMetres)}
      <span className="distance-badge-mode">
        {mode === 'route' ? 'walking' : 'straight line'}
      </span>
    </span>
  );
}
