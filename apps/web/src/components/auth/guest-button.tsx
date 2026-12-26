'use client';

import {
  useRouter,
} from 'next/navigation';
import {
  ArrowRight,
  Compass,
} from 'lucide-react';
import {
  authButtonIconClass,
} from '@/components/auth/auth-field-styles';

export function GuestButton({
  schoolId,
}: {
  schoolId: string;
}) {
  const router = useRouter();

  function handleContinue() {
    const trimmedSchoolId = schoolId.trim();

    if (!trimmedSchoolId) {
      router.push('/guest');
      return;
    }

    router.push(`/guest?school=${encodeURIComponent(trimmedSchoolId)}`);
  }

  return (
    <div className="mt-2xl grid gap-lg">
      <p className="flex items-center gap-md text-xs text-auth-muted">
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-auth-border-strong"
        />
        <span>or</span>
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-auth-border-strong"
        />
      </p>
      <button
        className="group flex w-full items-center gap-md rounded-xl border border-auth-border-strong bg-auth-surface px-lg py-md text-left transition hover:border-auth-blue/50 hover:bg-auth-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-auth-blue/40"
        onClick={handleContinue}
        type="button"
      >
        <span className="grid size-5xl shrink-0 place-items-center rounded-full border border-auth-blue/40 text-auth-blue">
          <Compass
            aria-hidden="true"
            className="size-xl"
          />
        </span>
        <span className="grid flex-1 gap-3xs">
          <strong className="text-sm font-semibold text-auth-text">
            Continue as guest
          </strong>
          <span className="text-xs text-auth-muted">
            Explore selected campus locations
          </span>
        </span>
        <ArrowRight
          aria-hidden="true"
          className={`${authButtonIconClass} text-auth-muted`}
        />
      </button>
    </div>
  );
}
