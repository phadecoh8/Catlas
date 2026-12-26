import Link from 'next/link';
import {
  CatlasLogo,
} from '@/components/layout/logo';

export function SplashScreen() {
  return (
    <Link
      aria-label="Tap to continue to Catlas"
      className="group fixed inset-0 z-50 flex min-h-svh flex-col items-center justify-center overflow-hidden bg-auth-blue px-2xl py-5xl text-white outline-none focus-visible:ring-4 focus-visible:ring-white focus-visible:ring-inset"
      href="/home"
    >
      <span className="block aspect-[137/99] w-24 overflow-hidden rounded-xl">
        <CatlasLogo variant="light" />
      </span>
      <span className="mt-2xl text-5xl font-semibold leading-none tracking-tight">
        Catlas
      </span>
      <span className="mt-sm text-tiny font-semibold uppercase tracking-caps text-white/90">
        Campus, mapped.
      </span>
      <span className="absolute inset-x-0 bottom-5xl text-center text-sm font-medium text-white/90 transition-colors group-hover:text-white">
        Tap to continue
      </span>
    </Link>
  );
}
