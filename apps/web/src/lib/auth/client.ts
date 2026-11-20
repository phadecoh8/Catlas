'use client';

import {
  createClient,
} from '@/lib/supabase/client';
import type {
  AuthSession,
} from './types';

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<boolean> {
  const {
    error,
  } = await createClient().auth.signInWithPassword({
    email,
    password,
  });

  return !error;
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

export async function signOut(options: {
  redirectTo: string
}): Promise<void> {
  await createClient().auth.signOut();
  window.location.assign(options.redirectTo);
}
