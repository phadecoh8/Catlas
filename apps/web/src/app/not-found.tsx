import Link from 'next/link';
import {
  CryingCat,
} from '@/components/cats/crying-cat';

export default function NotFound() {
  return (
    <main className="not-found-page">
      <CryingCat
        size={140}
        variant="searching"
      />
      <p className="text-sm font-bold text-[var(--color-error-text)]">404</p>
      <h1 className="font-[var(--font-heading)] text-3xl font-bold">
        Page not found
      </h1>
      <p className="not-found-description">
        We could not find that page. Check the address or return to Home.
      </p>
      <Link
        className="not-found-action"
        href="/home"
      >
        Go to home
      </Link>
    </main>
  );
}
