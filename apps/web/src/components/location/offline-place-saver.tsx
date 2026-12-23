'use client';

import {
  useOfflineLocation,
} from '@/hooks/use-offline-location';
import type {
  StudentPlaceDetail,
} from '@/lib/student/place-data';

export function OfflinePlaceSaver({
  detail,
}: {
  detail: StudentPlaceDetail;
}) {
  useOfflineLocation(detail.place.id, detail);

  return null;
}
