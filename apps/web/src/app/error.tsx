'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  CircleAlert,
  RotateCw,
} from 'lucide-react';

export default function ErrorPage({
  reset,
}: {
  error: Error & {
    digest?: string;
  };
  reset: () => void;
}) {
  return (
    <main className="app-error-page">
      <section
        aria-labelledby="app-error-title"
        className="app-error-card"
        role="alert"
      >
        <span aria-hidden="true" className="app-error-icon">
          <CircleAlert />
        </span>
        <p className="app-error-kicker">Something interrupted your page</p>
        <h1 id="app-error-title">Something went wrong</h1>
        <p className="app-error-description">
          We couldn’t load this part of Catlas. Your account and saved work are
          still here. Try loading the page again.
        </p>
        <div className="app-error-actions">
          <button onClick={reset} type="button">
            <RotateCw aria-hidden="true" />
            Try again
          </button>
          <Link href="/home">
            <ArrowLeft aria-hidden="true" />
            Back to Home
          </Link>
        </div>
        <p className="app-error-help">
          If this keeps happening, return to Home and try again in a moment.
        </p>
      </section>
    </main>
  );
}
