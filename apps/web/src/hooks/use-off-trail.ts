'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  distanceInMetres,
  distanceToPolylineMetres,
  type Coordinate,
} from '@/lib/geo';
import {
  WEAK_GPS_ACCURACY_METRES,
  type GeoPosition,
} from './use-geolocation';

export const OFF_TRAIL_BASE_METRES = 30;
export const OFF_TRAIL_ACCURACY_MULTIPLIER = 2;
export const OFF_TRAIL_GRACE_MS = 5_000;
export const REROUTE_COOLDOWN_MS = 20_000;
export const MAX_AUTO_REROUTES = 5;
export const ARRIVAL_RADIUS_METRES = 20;

export type OffTrailOptions = {
  point: GeoPosition | null;
  route: readonly Coordinate[] | null;
  destination: Coordinate;
  onReroute: () => Promise<unknown> | unknown;
};

export type OffTrailState = {
  isOffTrail: boolean;
  isRerouting: boolean;
  hasArrived: boolean;
  autoRerouteCount: number;
  needsManualReroute: boolean;
  rerouteNow: () => Promise<void>;
};

export function useOffTrail({
  point,
  route,
  destination,
  onReroute,
}: OffTrailOptions): OffTrailState {
  const [isOffTrail, setIsOffTrail] = useState(false);
  const [isRerouting, setIsRerouting] = useState(false);
  const [hasArrived, setHasArrived] = useState(false);
  const [autoRerouteCount, setAutoRerouteCount] = useState(0);
  const [needsManualReroute, setNeedsManualReroute] = useState(false);
  const [checkTick, setCheckTick] = useState(0);

  const onRerouteRef = useRef(onReroute);
  const offTrailSinceRef = useRef<number | null>(null);
  const lastRerouteAtRef = useRef<number | null>(null);
  const reroutingRef = useRef(false);
  const autoCountRef = useRef(0);
  const arrivedRef = useRef(false);
  const destinationKeyRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onRerouteRef.current = onReroute;
  }, [onReroute]);

  async function runReroute(manual: boolean): Promise<void> {
    if (reroutingRef.current) {
      return;
    }

    if (manual) {
      autoCountRef.current = 0;
      setAutoRerouteCount(0);
      setNeedsManualReroute(false);
    }

    offTrailSinceRef.current = null;
    lastRerouteAtRef.current = Date.now();
    reroutingRef.current = true;
    setIsOffTrail(false);
    setIsRerouting(true);

    try {
      await onRerouteRef.current();
    } finally {
      reroutingRef.current = false;
      setIsRerouting(false);
      setCheckTick((current) => current + 1);
    }
  }

  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const destinationKey = `${destination.lat},${destination.lng}`;

    if (destinationKeyRef.current !== destinationKey) {
      destinationKeyRef.current = destinationKey;
      arrivedRef.current = false;
      autoCountRef.current = 0;
      offTrailSinceRef.current = null;
      lastRerouteAtRef.current = null;
      setHasArrived(false);
      setAutoRerouteCount(0);
      setNeedsManualReroute(false);
    }

    if (reroutingRef.current || arrivedRef.current || !point) {
      setIsOffTrail(false);
      return;
    }

    if (point.accuracy > WEAK_GPS_ACCURACY_METRES) {
      offTrailSinceRef.current = null;
      setIsOffTrail(false);
      return;
    }

    if (
      distanceInMetres(point, destination)
      <= ARRIVAL_RADIUS_METRES
    ) {
      arrivedRef.current = true;
      offTrailSinceRef.current = null;
      setHasArrived(true);
      setIsOffTrail(false);
      return;
    }

    if (!route || route.length < 2) {
      offTrailSinceRef.current = null;
      setIsOffTrail(false);
      return;
    }

    const allowedDistance = Math.max(
      OFF_TRAIL_BASE_METRES,
      point.accuracy * OFF_TRAIL_ACCURACY_MULTIPLIER,
    );
    const distance = distanceToPolylineMetres(point, route);

    if (distance <= allowedDistance) {
      offTrailSinceRef.current = null;
      setIsOffTrail(false);
      return;
    }

    const now = Date.now();

    setIsOffTrail(true);

    if (offTrailSinceRef.current === null) {
      offTrailSinceRef.current = now;
    }

    const graceDue = offTrailSinceRef.current + OFF_TRAIL_GRACE_MS;
    const cooldownDue = lastRerouteAtRef.current === null
      ? 0
      : lastRerouteAtRef.current + REROUTE_COOLDOWN_MS;
    const dueAt = Math.max(graceDue, cooldownDue);

    if (now < dueAt) {
      timerRef.current = setTimeout(() => {
        setCheckTick((current) => current + 1);
      }, dueAt - now);
      return;
    }

    if (autoCountRef.current >= MAX_AUTO_REROUTES) {
      setNeedsManualReroute(true);
      return;
    }

    autoCountRef.current += 1;
    setAutoRerouteCount(autoCountRef.current);
    void runReroute(false);
  }, [
    checkTick,
    destination.lat,
    destination.lng,
    point,
    route,
  ]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function rerouteNow(): Promise<void> {
    await runReroute(true);
  }

  return {
    isOffTrail,
    isRerouting,
    hasArrived,
    autoRerouteCount,
    needsManualReroute,
    rerouteNow,
  };
}
