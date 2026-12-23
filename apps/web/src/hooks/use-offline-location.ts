'use client';

import {
  useEffect,
  useState,
} from 'react';
import {
  readOfflinePlace,
  saveOfflinePlace,
} from '@/lib/offline-cache';
import type {
  StudentPlaceDetail,
} from '@/lib/student/place-data';

export function useOfflineLocation(
  placeId: string,
  initialDetail: StudentPlaceDetail | null,
) {
  const [detail, setDetail] = useState<StudentPlaceDetail | null>(() => {
    return initialDetail ?? readOfflinePlace(placeId);
  });
  const [isOffline, setIsOffline] = useState(false);
  const [isUsingSavedData, setIsUsingSavedData] = useState(
    !initialDetail && detail !== null,
  );

  useEffect(() => {
    if (initialDetail) {
      setDetail(initialDetail);
      setIsUsingSavedData(false);
      saveOfflinePlace(initialDetail);
      return;
    }

    const saved = readOfflinePlace(placeId);

    if (saved) {
      setDetail(saved);
      setIsUsingSavedData(true);
    }
  }, [
    initialDetail,
    placeId,
  ]);

  useEffect(() => {
    const updateOnlineState = () => {
      setIsOffline(
        typeof navigator !== 'undefined' && navigator.onLine === false,
      );
    };

    updateOnlineState();
    window.addEventListener('online', updateOnlineState);
    window.addEventListener('offline', updateOnlineState);

    return () => {
      window.removeEventListener('online', updateOnlineState);
      window.removeEventListener('offline', updateOnlineState);
    };
  }, []);

  return {
    detail,
    isOffline,
    isUsingSavedData,
  };
}
