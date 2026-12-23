'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  MapPin,
} from 'lucide-react';
import {
  sortNearbyBuildings,
} from '@/lib/geo';

export type HomeBuildingOption = {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
};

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
  buildings,
}: {
  buildings: HomeBuildingOption[];
}) {
  const [state, setState] = useState<LocationLabelState>({
    status: 'loading',
  });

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

        const nearby = sortNearbyBuildings(
          {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
          buildings,
        );
        const nearest = nearby[0];

        setState({
          status: 'ready',
          label: nearest
            ? `Near ${nearest.name}`
            : 'Your current location',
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
        enableHighAccuracy: false,
        maximumAge: 60_000,
        timeout: 10_000,
      },
    );

    return () => {
      active = false;
    };
  }, [buildings]);

  return (
    <div className="campus-line">
      <MapPin aria-hidden="true" />
      <span aria-live="polite">{labelForState(state)}</span>
    </div>
  );
}
