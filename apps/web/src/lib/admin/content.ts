import type {
  SupabaseConfig,
} from '@/lib/supabase/config';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import type {
  AuthUser,
} from '@/lib/auth/types';

export const CONTENT_POSTER_ROLES = [
  'school',
  'dean',
  'hod',
  'committee',
] as const;

export const CLASS_POSTER_ROLES = [
  'class_governor',
] as const;

export type ContentPosterRole = typeof CONTENT_POSTER_ROLES[number];
export type ContentScope = 'school' | 'faculty' | 'department';

export type PosterScope = {
  role: ContentPosterRole;
  schoolId: string;
  facultyId: string | null;
  departmentId: string | null;
  scope: ContentScope;
};

export type GovernorScope = {
  schoolId: string;
  facultyId: string;
  departmentId: string;
  level: number;
};

export type ScopeResult<T> =
  | {
    ok: true;
    scope: T;
  }
  | {
    ok: false;
    status: number;
    code: string;
    message: string;
  };

export function isContentPosterRole(role: string): role is ContentPosterRole {
  return (CONTENT_POSTER_ROLES as readonly string[]).includes(role);
}

export function resolvePosterScope(
  user: AuthUser,
): ScopeResult<PosterScope> {
  if (!isContentPosterRole(user.role)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message: 'Your role cannot post announcements or events.',
    };
  }

  if (!user.schoolId) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'Your account is missing a school scope.',
    };
  }

  if (user.role === 'school') {
    return {
      ok: true,
      scope: {
        role: 'school',
        schoolId: user.schoolId,
        facultyId: null,
        departmentId: null,
        scope: 'school',
      },
    };
  }

  if (user.role === 'dean') {
    if (!user.facultyId) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'Your account is missing a faculty scope.',
      };
    }

    return {
      ok: true,
      scope: {
        role: 'dean',
        schoolId: user.schoolId,
        facultyId: user.facultyId,
        departmentId: null,
        scope: 'faculty',
      },
    };
  }

  if (!user.facultyId || !user.departmentId) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'Your account is missing a department scope.',
    };
  }

  return {
    ok: true,
    scope: {
      role: user.role,
      schoolId: user.schoolId,
      facultyId: user.facultyId,
      departmentId: user.departmentId,
      scope: 'department',
    },
  };
}

export function resolveGovernorScope(
  user: AuthUser,
): ScopeResult<GovernorScope> {
  if (user.role !== 'class_governor') {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message: 'Only a class governor can post class updates and assignments.',
    };
  }

  if (
    !user.schoolId
    || !user.facultyId
    || !user.departmentId
    || !user.level
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'Your account is missing a class scope.',
    };
  }

  return {
    ok: true,
    scope: {
      schoolId: user.schoolId,
      facultyId: user.facultyId,
      departmentId: user.departmentId,
      level: user.level,
    },
  };
}

export function lagosDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

type AcademicSessionRow = {
  ends_on: string;
};

export type SessionLockResult =
  | {
    ok: true;
    locked: boolean;
  }
  | {
    ok: false;
    status: number;
    code: string;
    message: string;
  };

export async function readSessionLock(
  config: SupabaseConfig,
  schoolId: string,
): Promise<SessionLockResult> {
  const params = new URLSearchParams({
    select: 'ends_on',
    school_id: `eq.${schoolId}`,
    limit: '1',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/academic_sessions?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'SESSION_UNAVAILABLE',
      message: 'We could not check the academic session. Try again shortly.',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: 502,
      code: 'SESSION_QUERY_FAILED',
      message: 'We could not check the academic session. Try again later.',
    };
  }

  const rows = (await response.json()) as AcademicSessionRow[];
  const endsOn = rows[0]?.ends_on;

  if (!endsOn) {
    return {
      ok: true,
      locked: false,
    };
  }

  return {
    ok: true,
    locked: lagosDateString() > endsOn,
  };
}

export function sessionLockedResponse() {
  return Response.json(
    {
      error: {
        code: 'SESSION_LOCKED',
        message:
          'The academic session has ended. Uploads are blocked until the School updates the session dates.',
      },
    },
    {
      status: 423,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export function scopeQueryParams(scope: PosterScope): URLSearchParams {
  const params = new URLSearchParams({
    select: '*',
    school_id: `eq.${scope.schoolId}`,
    order: 'created_at.desc,id.desc',
    limit: '100',
  });

  params.set('scope', `eq.${scope.scope}`);

  if (scope.scope === 'faculty') {
    params.set('faculty_id', `eq.${scope.facultyId}`);
  }

  if (scope.scope === 'department') {
    params.set('department_id', `eq.${scope.departmentId}`);
  }

  return params;
}

export function scopeInsertFields(scope: PosterScope) {
  return {
    school_id: scope.schoolId,
    faculty_id: scope.facultyId,
    department_id: scope.departmentId,
    scope: scope.scope,
    author_role: scope.role,
  };
}

export function scopeRowParams(
  scope: PosterScope,
  id: string,
): URLSearchParams {
  const params = new URLSearchParams({
    id: `eq.${id}`,
    school_id: `eq.${scope.schoolId}`,
    scope: `eq.${scope.scope}`,
  });

  if (scope.scope === 'faculty') {
    params.set('faculty_id', `eq.${scope.facultyId}`);
  }

  if (scope.scope === 'department') {
    params.set('department_id', `eq.${scope.departmentId}`);
  }

  return params;
}

export function governorRowParams(
  scope: GovernorScope,
  id: string,
): URLSearchParams {
  return new URLSearchParams({
    id: `eq.${id}`,
    school_id: `eq.${scope.schoolId}`,
    department_id: `eq.${scope.departmentId}`,
    level: `eq.${scope.level}`,
  });
}
