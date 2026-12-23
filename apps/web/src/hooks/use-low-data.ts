'use client';

import {
  useSyncExternalStore,
} from 'react';
import {
  getLowDataSnapshot,
  getServerLowDataSnapshot,
  getServerSlowConnectionSnapshot,
  getSlowConnectionSnapshot,
  setLowDataEnabled,
  subscribeLowData,
} from '@/lib/low-data';

export function useLowData() {
  const lowData = useSyncExternalStore(
    subscribeLowData,
    getLowDataSnapshot,
    getServerLowDataSnapshot,
  );
  const isSlowConnection = useSyncExternalStore(
    subscribeLowData,
    getSlowConnectionSnapshot,
    getServerSlowConnectionSnapshot,
  );

  return {
    lowData,
    isSlowConnection,
    setLowData: setLowDataEnabled,
  };
}
