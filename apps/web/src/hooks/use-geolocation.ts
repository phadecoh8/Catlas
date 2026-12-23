'use client';

import {
  useEffect,
  useState,
} from 'react';

export const WEAK_GPS_ACCURACY_METRES = 50;

export type GeoPosition = {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
};

export type GeolocationStatus =
  | 'idle'
  | 'requesting'
  | 'ready'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

export type GeolocationState = {
  point: GeoPosition | null;
  status: GeolocationStatus;
  isWeak: boolean;
  retry: () => void;
};

function statusForError(error: GeolocationPositionError): GeolocationStatus {
  if (error.code === error.PERMISSION_DENIED) {
    return 'denied';
  }

  if (error.code === error.TIMEOUT) {
    return 'timeout';
  }

  return 'unavailable';
}

export function useGeolocation(enabled = true): GeolocationState {
  const [point, setPoint] = useState<GeoPosition | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [isWeak, setIsWeak] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    if (
      typeof navigator === 'undefined'
      || !navigator.geolocation
      || typeof navigator.geolocation.watchPosition !== 'function'
    ) {
      setStatus('unsupported');
      return;
    }

    let cancelled = false;
    let lastGoodPoint: GeoPosition | null = null;

    setStatus('requesting');

    const handleSuccess = (position: GeolocationPosition) => {
      if (cancelled) {
        return;
      }

      const accuracy = Number.isFinite(position.coords.accuracy)
        ? position.coords.accuracy
        : 0;
      const nextPoint: GeoPosition = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy,
        timestamp: Number.isFinite(position.timestamp)
          ? position.timestamp
          : Date.now(),
      };
      const nextIsWeak = accuracy > WEAK_GPS_ACCURACY_METRES;

      setStatus('ready');

      if (nextIsWeak) {
        setIsWeak(true);

        if (lastGoodPoint) {
          return;
        }

        // Keep a first rough reading usable instead of showing an empty map.
        setPoint(nextPoint);
        return;
      }

      lastGoodPoint = nextPoint;
      setIsWeak(false);
      setPoint(nextPoint);
    };

    const handleError = (error: GeolocationPositionError) => {
      if (cancelled) {
        return;
      }

      setStatus(statusForError(error));
    };

    const watchId = navigator.geolocation.watchPosition(
      handleSuccess,
      handleError,
      {
        enableHighAccuracy: true,
        maximumAge: 5_000,
        timeout: 15_000,
      },
    );

    return () => {
      cancelled = true;

      if (typeof navigator.geolocation.clearWatch === 'function') {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [
    attempt,
    enabled,
  ]);

  function retry() {
    setStatus('requesting');
    setAttempt((current) => current + 1);
  }

  return {
    point,
    status,
    isWeak,
    retry,
  };
}
