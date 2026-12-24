import {
  z,
} from 'zod';
import {
  relationName,
  type RelationRow,
} from '@/lib/admin/places';
import type {
  AuthUser,
} from '@/lib/auth/types';
import type {
  ScopeResult,
} from '@/lib/admin/content';

export const feedbackSchema = z.object({
  message: z.string()
    .trim()
    .min(1)
    .max(2000),
});

export type FeedbackScope = {
  schoolId: string;
  facultyId: string | null;
  departmentId: string | null;
};

type FeedbackProfileRow = {
  first_name: string | null;
  surname: string | null;
  level: number | null;
};

export type FeedbackRow = {
  id: string;
  school_id: string;
  faculty_id: string;
  department_id: string;
  user_id: string;
  message: string;
  status: string;
  created_at: string;
  updated_at: string;
  profiles: FeedbackProfileRow | FeedbackProfileRow[] | null;
  schools: RelationRow | RelationRow[] | null;
  faculties: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

export const FEEDBACK_SELECT =
  'id,school_id,faculty_id,department_id,user_id,message,status,' +
  'created_at,updated_at,profiles(first_name,surname,level),' +
  'schools(name),faculties(name),departments(name)';

function firstRelation<T>(
  value: T | T[] | null | undefined,
): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

export function mapFeedback(row: FeedbackRow) {
  const profile = firstRelation(row.profiles);
  const firstName = profile?.first_name?.trim() ?? '';
  const surname = profile?.surname?.trim() ?? '';
  const studentName = [
    firstName,
    surname,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    id: row.id,
    message: row.message,
    status: row.status,
    studentName: studentName || 'Student',
    studentLevel: profile?.level ?? null,
    schoolName: relationName(row.schools),
    facultyName: relationName(row.faculties),
    departmentName: relationName(row.departments),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function resolveFeedbackScope(
  user: AuthUser,
): ScopeResult<FeedbackScope> {
  const allowedRoles = [
    'school',
    'dean',
    'hod',
    'committee',
  ];

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message: 'Your role cannot view student feedback.',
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
        schoolId: user.schoolId,
        facultyId: null,
        departmentId: null,
      },
    };
  }

  if (!user.facultyId) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'Your account is missing a faculty scope.',
    };
  }

  if (user.role === 'dean') {
    return {
      ok: true,
      scope: {
        schoolId: user.schoolId,
        facultyId: user.facultyId,
        departmentId: null,
      },
    };
  }

  if (!user.departmentId) {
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
      schoolId: user.schoolId,
      facultyId: user.facultyId,
      departmentId: user.departmentId,
    },
  };
}

export function feedbackQueryParams(scope: FeedbackScope): URLSearchParams {
  const params = new URLSearchParams({
    select: FEEDBACK_SELECT,
    school_id: `eq.${scope.schoolId}`,
    order: 'created_at.desc,id.desc',
    limit: '100',
  });

  if (scope.facultyId) {
    params.set('faculty_id', `eq.${scope.facultyId}`);
  }

  if (scope.departmentId) {
    params.set('department_id', `eq.${scope.departmentId}`);
  }

  return params;
}
