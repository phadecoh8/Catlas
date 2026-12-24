import {
  Skeleton,
} from '@/components/ui/skeleton';

export default function AppLoading() {
  return (
    <main
      aria-label="Loading page"
      aria-live="polite"
      className="app-screen information-screen"
      role="status"
    >
      <div className="grid gap-4 py-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </main>
  );
}
