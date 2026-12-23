import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  AuthUser,
} from '@/lib/auth/types';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  limit: z.coerce.number()
    .int()
    .min(1)
    .max(50)
    .default(20),
  cursor: z.string()
    .max(300)
    .optional(),
  level: z.coerce.number()
    .int()
    .min(100)
    .max(500)
    .multipleOf(100)
    .optional(),
  departmentId: z.string()
    .uuid()
    .optional(),
});

type RelationRow = {
  name: string | null;
};

type StudentRow = {
  id: string;
  first_name: string | null;
  surname: string | null;
  matric_no: string | null;
  phone: string | null;
  level: number | null;
  department_id: string | null;
  faculty_id: string | null;
  departments: RelationRow | RelationRow[] | null;
  faculties: RelationRow | RelationRow[] | null;
};

type Scope = {
  departmentId: string | null;
  facultyId: string | null;
  level: number | null;
  schoolId: string;
};

type ScopeResult =
  | {
    ok: true;
    scope: Scope;
  }
  | {
    ok: false;
    status: number;
    code: string;
    message: string;
  };

const STUDENT_ROLES = new Set([
  'class_governor',
  'committee',
  'hod',
  'dean',
  'school',
]);

function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
}

function encodeCursor(offset: number): string {
  return Buffer.from(
    JSON.stringify({
      offset,
    }),
    'utf8',
  ).toString('base64url');
}

function decodeCursor(value: string | undefined): number | null {
  if (!value) {
    return 0;
  }

  try {
    const decoded = Buffer.from(value, 'base64url')
      .toString('utf8');
    const parsed = JSON.parse(decoded) as {
      offset?: unknown;
    };
    const offset = parsed.offset;

    if (
      typeof offset !== 'number'
      || !Number.isInteger(offset)
      || offset < 0
      || offset > 1_000_000
    ) {
      return null;
    }

    return offset;
  } catch {
    return null;
  }
}

function resolveScope(
  user: AuthUser,
  filters: {
    departmentId?: string;
    level?: number;
  },
): ScopeResult {
  const role = user.role;

  if (role === 'founder') {
    return {
      ok: false,
      status: 403,
      code: 'FOUNDER_COUNTS_ONLY',
      message: 'The founder dashboard shows school-level counts only.',
    };
  }

  if (!STUDENT_ROLES.has(role)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message: 'You cannot access the student list.',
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

  if (role === 'class_governor') {
    if (!user.departmentId || !user.level) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'Your account is missing a department or level scope.',
      };
    }

    if (
      filters.level !== undefined && filters.level !== user.level
    ) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'You cannot view another level.',
      };
    }

    if (
      filters.departmentId !== undefined
      && filters.departmentId !== user.departmentId
    ) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'You cannot view another department.',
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

  if (role === 'hod' || role === 'committee') {
    if (!user.facultyId || !user.departmentId) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'Your account is missing a department scope.',
      };
    }

    if (
      filters.departmentId !== undefined
      && filters.departmentId !== user.departmentId
    ) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_SCOPE',
        message: 'You cannot view another department.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId: user.schoolId,
        facultyId: user.facultyId,
        departmentId: user.departmentId,
        level: filters.level ?? null,
      },
    };
  }

  if (role === 'dean') {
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
        schoolId: user.schoolId,
        facultyId: user.facultyId,
        departmentId: filters.departmentId ?? null,
        level: filters.level ?? null,
      },
    };
  }

  return {
    ok: true,
    scope: {
      schoolId: user.schoolId,
      facultyId: null,
      departmentId: filters.departmentId ?? null,
      level: filters.level ?? null,
    },
  };
}

function mapStudent(row: StudentRow) {
  const firstName = row.first_name?.trim() ?? '';
  const surname = row.surname?.trim() ?? '';

  return {
    id: row.id,
    firstName,
    surname,
    name: [
      firstName,
      surname,
    ]
      .filter(Boolean)
      .join(' ')
      .trim(),
    matricNo: row.matric_no?.trim() ?? '',
    phone: row.phone?.trim() ?? '',
    level: row.level,
    departmentId: row.department_id,
    department: relationName(row.departments),
    facultyId: row.faculty_id,
    faculty: relationName(row.faculties),
  };
}

export async function GET(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'STUDENTS_NOT_CONFIGURED',
      'The student list is not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Sign in to view students.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before viewing students.',
    );
  }

  const url = new URL(request.url);
  const rawQuery = {
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
    level: url.searchParams.get('level') ?? undefined,
    departmentId: url.searchParams.get('departmentId') ?? undefined,
  };
  const parsedQuery = querySchema.safeParse(rawQuery);

  if (!parsedQuery.success) {
    return apiError(
      400,
      'INVALID_QUERY',
      'Check the student list filters and try again.',
    );
  }

  const offset = decodeCursor(parsedQuery.data.cursor);

  if (offset === null) {
    return apiError(
      400,
      'INVALID_CURSOR',
      'The page cursor is invalid.',
    );
  }

  const scopeResult = resolveScope(session.user, {
    level: parsedQuery.data.level,
    departmentId: parsedQuery.data.departmentId,
  });

  if (!scopeResult.ok) {
    return apiError(
      scopeResult.status,
      scopeResult.code,
      scopeResult.message,
    );
  }

  const {
    scope,
  } = scopeResult;
  const {
    limit,
  } = parsedQuery.data;
  const params = new URLSearchParams();

  params.set(
    'select',
    'id,first_name,surname,matric_no,phone,level,department_id,' +
    'faculty_id,departments(name),faculties(name)',
  );
  params.append('school_id', `eq.${scope.schoolId}`);
  params.append('role', 'eq.student');

  if (scope.facultyId) {
    params.append('faculty_id', `eq.${scope.facultyId}`);
  }

  if (scope.departmentId) {
    params.append('department_id', `eq.${scope.departmentId}`);
  }

  if (scope.level !== null) {
    params.append('level', `eq.${scope.level}`);
  }

  params.set('order', 'level.asc,surname.asc,first_name.asc,id.asc');
  params.set('limit', String(limit));
  params.set('offset', String(offset));

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/profiles?${params.toString()}`,
      {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Prefer: 'count=exact',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'STUDENTS_UNAVAILABLE',
      'The student list is unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'STUDENTS_QUERY_FAILED',
      'We could not load students. Please try again later.',
    );
  }

  const rows = (await response.json()) as StudentRow[];
  const contentRange = response.headers.get('content-range');
  const totalValue = contentRange?.split('/').at(-1);
  const total = totalValue && totalValue !== '*'
    ? Number(totalValue)
    : offset + rows.length;
  const items = rows.map(mapStudent);
  const nextOffset = offset + items.length;
  const nextCursor = nextOffset < total ? encodeCursor(nextOffset) : null;

  const auditOptions = [
    `role=${session.user.role}`,
  ];

  if (scope.level !== null) {
    auditOptions.push(`level=${scope.level}`);
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: scope.schoolId,
    actorRole: session.user.role,
    actorId: session.user.id,
    action: 'students.list_viewed',
    summary: `Viewed student list (${auditOptions.join(', ')})`,
  });

  if (!logged) {
    return apiError(
      503,
      'AUDIT_UNAVAILABLE',
      'We could not record this student-list access. Try again shortly.',
    );
  }

  return Response.json(
    {
      items,
      nextCursor,
      total,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
