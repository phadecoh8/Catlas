'use client';

import {
  useState,
} from 'react';
import {
  Skeleton,
} from '@/components/ui/skeleton';

type ImageWithSkeletonProps = {
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  src: string;
};

export function ImageWithSkeleton({
  alt,
  className = '',
  loading = 'lazy',
  src,
}: ImageWithSkeletonProps) {
  const [loadedSrc, setLoadedSrc] = useState('');
  const [failedSrc, setFailedSrc] = useState('');
  const isFinished = loadedSrc === src || failedSrc === src;

  return (
    <span className={`image-with-skeleton ${className}`}>
      {!isFinished ? (
        <Skeleton className="image-with-skeleton-placeholder" />
      ) : null}
      <img
        alt={alt}
        className={loadedSrc === src ? 'image-with-skeleton-loaded' : ''}
        decoding="async"
        loading={loading}
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        src={src}
      />
    </span>
  );
}
