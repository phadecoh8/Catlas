'use client';

import {
  createClient,
} from '@/lib/supabase/client';
import type {
  AuthSession,
} from './types';

export type SignInResult =
  | {
    ok: true;
  }
  | {
    ok: false;
    reason: 'email_not_confirmed' | 'rate_limited' | 'unknown';
  };

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<SignInResult> {
  const {
    error,
  } = await createClient().auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (!error) {
    return {
      ok: true,
    };
  }

  if (
    error.code === 'email_not_confirmed'
    || /email not confirmed/i.test(error.message)
  ) {
    return {
      ok: false,
      reason: 'email_not_confirmed',
    };
  }

  if (
    error.status === 429
    || error.code === 'over_request_rate_limit'
  ) {
    return {
      ok: false,
      reason: 'rate_limited',
    };
  }

  return {
    ok: false,
    reason: 'unknown',
  };
}

export async function getClientSession(): Promise<AuthSession> {
  const response = await fetch('/api/auth/session', {
    cache: 'no-store',
  });

  if (!response.ok) {
    return null;
  }

  const body = await response.json() as {
    session: AuthSession
  };

  return body.session;
}

export async function endClientSession(): Promise<void> {
  await createClient().auth.signOut({
    scope: 'local',
  });
}

export async function signOut(options: {
  redirectTo: string
}): Promise<void> {
  await createClient().auth.signOut();
  window.location.assign(options.redirectTo);
}
