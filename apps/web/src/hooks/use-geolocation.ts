'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  distanceInMetres,
} from '@/lib/geo';

export const WEAK_GPS_ACCURACY_METRES = 50;
export const GEOLOCATION_DEADBAND_METRES = 6;
export const GEOLOCATION_SMOOTHING_FACTOR = 0.35;
export const GEOLOCATION_SNAP_DISTANCE_METRES = 60;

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

export function smoothGeolocationPoint(
  previous: GeoPosition | null,
  next: GeoPosition,
): GeoPosition {
  if (!previous) {
    return next;
  }

  const movedMetres = distanceInMetres(previous, next);

  if (movedMetres <= GEOLOCATION_DEADBAND_METRES) {
    if (next.accuracy >= previous.accuracy) {
      return previous;
    }

    return {
      ...previous,
      accuracy: next.accuracy,
      timestamp: next.timestamp,
    };
  }

  if (movedMetres >= GEOLOCATION_SNAP_DISTANCE_METRES) {
    return next;
  }

  const factor = GEOLOCATION_SMOOTHING_FACTOR;

  return {
    lat: previous.lat + (next.lat - previous.lat) * factor,
    lng: previous.lng + (next.lng - previous.lng) * factor,
    accuracy: next.accuracy,
    timestamp: next.timestamp,
  };
}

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

        // Keep a first rough reading visible, but screens must not use it
        // as a walking start until the accuracy improves.
        setPoint((previous) => {
          return smoothGeolocationPoint(previous, nextPoint);
        });
        return;
      }

      const smoothed = smoothGeolocationPoint(
        lastGoodPoint,
        nextPoint,
      );

      lastGoodPoint = smoothed;
      setIsWeak(false);
      setPoint(smoothed);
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
