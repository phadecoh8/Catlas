import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  AuthUser,
} from '@/lib/auth/types';

export type StudentRouteAccess =
  | {
    ok: true;
    user: AuthUser;
    schoolId: string;
    facultyId: string | null;
    departmentId: string | null;
    userId: string;
  }
  | {
    ok: false;
    response: Response;
  };

export async function requireStudentApiAccess(
  resource = 'campus places',
): Promise<StudentRouteAccess> {
  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHENTICATED',
        `Sign in to view ${resource}.`,
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        `Change your temporary password before viewing ${resource}.`,
      ),
    };
  }

  if (session.user.role !== 'student') {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN_ROLE',
        `Only a student account can view ${resource}.`,
      ),
    };
  }

  if (session.user.enrollmentStatus !== 'accepted') {
    if (session.user.enrollmentStatus === 'declined') {
      return {
        ok: false,
        response: apiError(
          403,
          'ENROLLMENT_DECLINED',
          'Your student enrollment was declined. Contact your school.',
        ),
      };
    }

    return {
      ok: false,
      response: apiError(
        403,
        'ENROLLMENT_PENDING',
        'Your student enrollment is waiting for school review.',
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
    user: session.user,
    schoolId: session.user.schoolId,
    facultyId: session.user.facultyId,
    departmentId: session.user.departmentId,
    userId: session.user.id,
  };
}
