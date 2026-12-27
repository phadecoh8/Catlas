'use client';

import {
  createClient,
} from '@/lib/supabase/client';
import {
  getVerifyErrorMessage,
  normalizeCode,
} from './verification';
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
  try {
    const response = await fetch('/api/auth/sign-in', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
      cache: 'no-store',
    });
    const result = await response.json() as {
      reason?: string;
    };

    if (response.ok) {
      return {
        ok: true,
      };
    }

    if (result.reason === 'email_not_confirmed') {
      return {
        ok: false,
        reason: 'email_not_confirmed',
      };
    }

    if (result.reason === 'rate_limited') {
      return {
        ok: false,
        reason: 'rate_limited',
      };
    }

    return {
      ok: false,
      reason: 'unknown',
    };
  } catch {
    return {
      ok: false,
      reason: 'unknown',
    };
  }
}

export type PasswordResetRequestResult =
  | {
    ok: true;
  }
  | {
    ok: false;
    reason: 'rate_limited' | 'unavailable';
  };

export async function requestPasswordReset(
  email: string,
): Promise<PasswordResetRequestResult> {
  try {
    const {
      error,
    } = await createClient().auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      },
    );

    if (!error) {
      return {
        ok: true,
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

    if (typeof error.status === 'number' && error.status >= 500) {
      return {
        ok: false,
        reason: 'unavailable',
      };
    }

    // Unknown client errors still return the generic success response so
    // the page never reveals whether an email address is registered.
    return {
      ok: true,
    };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
    };
  }
}

export type VerifyPasswordResetCodeResult =
  | {
    ok: true;
  }
  | {
    ok: false;
    message: string;
  };

export async function verifyPasswordResetCode(
  email: string,
  code: string,
): Promise<VerifyPasswordResetCodeResult> {
  try {
    const {
      error,
    } = await createClient().auth.verifyOtp({
      email: email.trim(),
      token: normalizeCode(code),
      type: 'recovery',
    });

    if (!error) {
      return {
        ok: true,
      };
    }

    return {
      ok: false,
      message: getVerifyErrorMessage(error),
    };
  } catch {
    return {
      ok: false,
      message: 'Verification is unavailable right now. Try again shortly.',
    };
  }
}

export async function verifyEmailToken(
  tokenHash: string,
): Promise<VerifyPasswordResetCodeResult> {
  try {
    const {
      error,
    } = await createClient().auth.verifyOtp({
      token_hash: tokenHash.trim(),
      type: 'signup',
    });

    if (!error) {
      return {
        ok: true,
      };
    }

    return {
      ok: false,
      message: getVerifyErrorMessage(error),
    };
  } catch {
    return {
      ok: false,
      message: 'Verification is unavailable right now. Try again shortly.',
    };
  }
}

export async function verifyPasswordResetToken(
  tokenHash: string,
): Promise<VerifyPasswordResetCodeResult> {
  try {
    const {
      error,
    } = await createClient().auth.verifyOtp({
      token_hash: tokenHash.trim(),
      type: 'recovery',
    });

    if (!error) {
      return {
        ok: true,
      };
    }

    return {
      ok: false,
      message: getVerifyErrorMessage(error),
    };
  } catch {
    return {
      ok: false,
      message: 'Verification is unavailable right now. Try again shortly.',
    };
  }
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
