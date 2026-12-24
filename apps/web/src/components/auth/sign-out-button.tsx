'use client';

import {
  LogOut,
} from 'lucide-react';
import {
  signOut,
} from '@/lib/auth/client';

type SignOutButtonProps = {
  className?: string;
  label?: string;
  showIcon?: boolean;
};

export function SignOutButton({
  className = 'settings-signout-button',
  label = 'Sign out',
  showIcon = false,
}: SignOutButtonProps) {
  function handleSignOut() {
    void signOut({
      redirectTo: '/login',
    });
  }

  return (
    <button
      className={className}
      onClick={handleSignOut}
      type="button"
    >
      {showIcon ? (
        <LogOut aria-hidden="true" />
      ) : null}
      {label}
    </button>
  );
}
