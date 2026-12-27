'use client';

import {
  useEffect,
} from 'react';
import {
  fetchStudentPlaces,
} from '@/lib/student/client';

const warmedImages = new Map<string, HTMLImageElement>();

type NetworkInformation = {
  effectiveType?: string;
  saveData?: boolean;
};

function shouldWarmImages(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: NetworkInformation;
    }
  ).connection;

  return !connection?.saveData
    && connection?.effectiveType !== 'slow-2g'
    && connection?.effectiveType !== '2g';
}

export function HomeImagePreloader() {
  useEffect(() => {
    if (!shouldWarmImages()) {
      return;
    }

    let cancelled = false;

    async function warmSearchImages() {
      const result = await fetchStudentPlaces();

      if (!result.ok || cancelled) {
        return;
      }

      const imageUrls = [...new Set(
        result.places
          .map((place) => place.photoUrl?.trim() ?? '')
          .filter(Boolean),
      )].slice(0, 3);

      imageUrls.forEach((url) => {
        if (warmedImages.has(url)) {
          return;
        }

        const image = new window.Image();

        image.decoding = 'async';
        image.fetchPriority = 'low';
        image.src = url;
        warmedImages.set(url, image);
      });
    }

    void warmSearchImages();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
