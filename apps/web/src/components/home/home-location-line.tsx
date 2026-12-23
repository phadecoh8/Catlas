'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  MapPin,
} from 'lucide-react';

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
}: {
  schoolName: string;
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
      () => {
        if (!active) {
          return;
        }

        setState({
          status: 'ready',
          label: trimmedSchoolName || 'Your current location',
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
  }, [trimmedSchoolName]);

  return (
    <div className="campus-line">
      <MapPin aria-hidden="true" />
      <span aria-live="polite">{labelForState(state)}</span>
    </div>
  );
}
