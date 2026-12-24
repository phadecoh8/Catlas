import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  ActiveSession,
  AuthSession,
} from '@/lib/auth/types';

export type FounderApiAccess =
  | {
    ok: true;
    session: ActiveSession;
  }
  | {
    ok: false;
    response: Response;
  };

function isFounder(session: AuthSession): session is ActiveSession {
  return (
    session?.user.role === 'founder'
    && session.user.provider === 'supabase'
    && Boolean(session.user.id)
  );
}

export async function requireFounderApi(): Promise<FounderApiAccess> {
  const session = await getSession();

  if (!isFounder(session)) {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN',
        'Founder sign-in is required.',
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Change your temporary password before using founder tools.',
      ),
    };
  }

  return {
    ok: true,
    session,
  };
}
