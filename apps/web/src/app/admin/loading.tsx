import {
  Skeleton,
} from '@/components/ui/skeleton';

export default function AdminLoading() {
  return (
    <main
      aria-label="Loading dashboard"
      aria-live="polite"
      className="mx-auto grid min-h-screen w-full max-w-6xl gap-4 px-4 py-8"
      role="status"
    >
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="mt-4 h-56 w-full" />
      <Skeleton className="h-56 w-full" />
    </main>
  );
}
