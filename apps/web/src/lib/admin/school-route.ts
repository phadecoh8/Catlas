import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  ActiveSession,
} from '@/lib/auth/types';

export type SchoolRouteAccess =
  | {
    ok: true;
    session: ActiveSession;
    schoolId: string;
  }
  | {
    ok: false;
    response: Response;
  };

export async function requireSchoolApiAccess(): Promise<SchoolRouteAccess> {
  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHENTICATED',
        'Sign in to manage campus places.',
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Change your temporary password before managing campus places.',
      ),
    };
  }

  if (session.user.role !== 'school') {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN_ROLE',
        'Only a School dashboard account can manage campus places.',
      ),
    };
  }

  if (!session.user.schoolId) {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN_SCOPE',
        'Your account is missing a school scope.',
      ),
    };
  }

  return {
    ok: true,
    session,
    schoolId: session.user.schoolId,
  };
}
