'use client';

import {
  useRouter,
} from 'next/navigation';
import {
  useState,
} from 'react';
import {
  RefreshCw,
} from 'lucide-react';
import {
  signOut,
} from '@/lib/auth/client';

export function EnrollmentStatusActions() {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleRefresh() {
    setIsRefreshing(true);

    try {
      router.refresh();
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSignOut() {
    await signOut({
      redirectTo: '/login',
    });
  }

  return (
    <div className="grid gap-3">
      <button
        className="admin-login-submit inline-flex items-center justify-center gap-2"
        disabled={isRefreshing}
        onClick={() => {
          void handleRefresh();
        }}
        type="button"
      >
        <RefreshCw
          aria-hidden="true"
          className="h-4 w-4"
        />
        {isRefreshing ? 'Refreshing...' : 'Check status'}
      </button>
      <button
        className="min-h-11 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold"
        onClick={() => {
          void handleSignOut();
        }}
        type="button"
      >
        Sign out
      </button>
    </div>
  );
}
