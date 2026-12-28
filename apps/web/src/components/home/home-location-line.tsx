'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  MapPin,
} from 'lucide-react';
import {
  distanceInMetres,
  type Coordinate,
} from '@/lib/geo';
import {
  formatDistanceMetres,
} from '@/lib/student/place-data';

type LocationLabelState =
  | {
    status: 'loading';
  }
  | {
    status: 'ready';
    label: string;
  }
  | {
    status: 'denied';
  }
  | {
    status: 'unavailable';
  };

function labelForState(state: LocationLabelState): string {
  if (state.status === 'ready') {
    return state.label;
  }

  if (state.status === 'denied') {
    return 'Location permission denied';
  }

  if (state.status === 'unavailable') {
    return 'Location unavailable';
  }

  return 'Checking your location...';
}

export function HomeLocationLine({
  schoolName,
  campusCoordinates,
}: {
  schoolName: string;
  campusCoordinates: Coordinate[];
}) {
  const [state, setState] = useState<LocationLabelState>({
    status: 'loading',
  });
  const trimmedSchoolName = schoolName.trim();

  useEffect(() => {
    if (
      typeof navigator === 'undefined'
      || !navigator.geolocation
    ) {
      setState({
        status: 'unavailable',
      });
      return;
    }

    let active = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) {
          return;
        }

        const currentPosition = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const nearestCampusDistance = campusCoordinates
          .map((coordinate) => {
            return distanceInMetres(currentPosition, coordinate);
          })
          .sort((first, second) => {
            return first - second;
          })[0];
        const coordinatesLabel = `${currentPosition.lat.toFixed(5)}, `
          + currentPosition.lng.toFixed(5);
        const distanceLabel = nearestCampusDistance === undefined
          ? ''
          : ` · ${formatDistanceMetres(nearestCampusDistance)} to `
            + `${trimmedSchoolName || 'campus'}`;

        setState({
          status: 'ready',
          label: `${coordinatesLabel}${distanceLabel}`,
        });
      },
      (error) => {
        if (!active) {
          return;
        }

        if (error.code === error.PERMISSION_DENIED) {
          setState({
            status: 'denied',
          });
          return;
        }

        setState({
          status: 'unavailable',
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10_000,
        timeout: 10_000,
      },
    );

    return () => {
      active = false;
    };
  }, [campusCoordinates, trimmedSchoolName]);

  return (
    <div className="campus-line">
      <MapPin aria-hidden="true" />
      <span aria-live="polite">{labelForState(state)}</span>
    </div>
  );
}
