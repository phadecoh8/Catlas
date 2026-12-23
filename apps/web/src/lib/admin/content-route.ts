import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  ActiveSession,
} from '@/lib/auth/types';
import {
  resolveGovernorScope,
  resolvePosterScope,
  type GovernorScope,
  type PosterScope,
} from '@/lib/admin/content';

type ApiAccess<TScope> =
  | {
    ok: true;
    session: ActiveSession;
    scope: TScope;
  }
  | {
    ok: false;
    response: Response;
  };

async function readBaseSession(): Promise<
  | {
    ok: true;
    session: ActiveSession;
  }
  | {
    ok: false;
    response: Response;
  }
> {
  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHENTICATED',
        'Sign in to manage school content.',
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Change your temporary password before managing school content.',
      ),
    };
  }

  return {
    ok: true,
    session,
  };
}

export async function requireContentPosterApi(): Promise<
  ApiAccess<PosterScope>
> {
  const base = await readBaseSession();

  if (!base.ok) {
    return base;
  }

  const scope = resolvePosterScope(base.session.user);

  if (!scope.ok) {
    return {
      ok: false,
      response: apiError(
        scope.status,
        scope.code,
        scope.message,
      ),
    };
  }

  return {
    ok: true,
    session: base.session,
    scope: scope.scope,
  };
}

export async function requireGovernorApi(): Promise<
  ApiAccess<GovernorScope>
> {
  const base = await readBaseSession();

  if (!base.ok) {
    return base;
  }

  const scope = resolveGovernorScope(base.session.user);

  if (!scope.ok) {
    return {
      ok: false,
      response: apiError(
        scope.status,
        scope.code,
        scope.message,
      ),
    };
  }

  return {
    ok: true,
    session: base.session,
    scope: scope.scope,
  };
}
