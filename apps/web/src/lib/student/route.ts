import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';

export type StudentRouteAccess =
  | {
    ok: true;
    schoolId: string;
    facultyId: string | null;
    departmentId: string | null;
    userId: string;
  }
  | {
    ok: false;
    response: Response;
  };

export async function requireStudentApiAccess(): Promise<StudentRouteAccess> {
  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHENTICATED',
        'Sign in to view campus places.',
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Change your temporary password before viewing campus places.',
      ),
    };
  }

  if (session.user.role !== 'student') {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN_ROLE',
        'Only a student account can view campus places.',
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
    schoolId: session.user.schoolId,
    facultyId: session.user.facultyId,
    departmentId: session.user.departmentId,
    userId: session.user.id,
  };
}
