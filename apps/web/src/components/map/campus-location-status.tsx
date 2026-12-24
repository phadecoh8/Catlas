'use client';

import {
  MapPin,
} from 'lucide-react';
import type {
  GeolocationStatus,
} from '@/hooks/use-geolocation';

type CampusLocationStatusProps = {
  status: GeolocationStatus;
  isWeak?: boolean;
  onRetry?: () => void;
};

function statusContent(
  status: GeolocationStatus,
  isWeak: boolean,
): {
  title: string;
  description: string;
  canRetry: boolean;
} | null {
  if (status === 'ready') {
    if (!isWeak) {
      return null;
    }

    return {
      title: 'GPS signal is weak',
      description:
        'Your position on the map may be approximate. Move to an open '
        + 'area and try again.',
      canRetry: true,
    };
  }

  if (status === 'idle') {
    return null;
  }

  if (status === 'requesting') {
    return {
      title: 'Finding your location...',
      description:
        'Allow location access to see where you are on the map.',
      canRetry: false,
    };
  }

  if (status === 'denied') {
    return {
      title: 'Location permission denied',
      description:
        'Allow location access in your browser to see your position. '
        + 'Campus places still work without it.',
      canRetry: true,
    };
  }

  if (status === 'timeout') {
    return {
      title: 'Location request timed out',
      description:
        'Check that location services are on and try again.',
      canRetry: true,
    };
  }

  if (status === 'unavailable') {
    return {
      title: 'Location unavailable',
      description:
        'Your device could not find your position right now. Check that '
        + 'location services are on and try again.',
      canRetry: true,
    };
  }

  return {
    title: 'Location not supported',
    description:
      'This browser cannot share your location. Campus places are still '
      + 'available on the map.',
    canRetry: false,
  };
}

export function CampusLocationStatus({
  status,
  isWeak = false,
  onRetry,
}: CampusLocationStatusProps) {
  const content = statusContent(status, isWeak);

  if (!content) {
    return null;
  }

  return (
    <section
      aria-live="polite"
      className="campus-location-status"
      role={status === 'requesting' ? 'status' : 'alert'}
    >
      <MapPin aria-hidden="true" />
      <div>
        <h2>{content.title}</h2>
        <p>{content.description}</p>
        {content.canRetry && onRetry ? (
          <button
            className="outline-action"
            onClick={onRetry}
            type="button"
          >
            TRY AGAIN
          </button>
        ) : null}
      </div>
    </section>
  );
}
