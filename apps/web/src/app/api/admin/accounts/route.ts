import {
  randomInt,
} from 'node:crypto';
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
  ActiveSession,
  AuthSession,
} from '@/lib/auth/types';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const CHILD_ROLE_BY_PARENT = {
  founder: 'school',
  school: 'faculty',
  faculty: 'hod',
  hod: 'class_governor',
} as const;

type ParentRole = keyof typeof CHILD_ROLE_BY_PARENT;

const accountRoleSchema = z.enum([
  'school',
  'faculty',
  'hod',
  'class_governor',
]);

const createAccountSchema = z.object({
  firstName: z.string()
    .trim()
    .min(1)
    .max(80),
  surname: z.string()
    .trim()
    .min(1)
    .max(80),
  phone: z.string()
    .trim()
    .min(7)
    .max(24),
  email: z.string()
    .trim()
    .email()
    .max(254),
  role: accountRoleSchema,
  schoolId: z.string()
    .uuid()
    .nullable()
    .optional(),
  facultyId: z.string()
    .uuid()
    .nullable()
    .optional(),
  departmentId: z.string()
    .uuid()
    .nullable()
    .optional(),
  level: z.number()
    .int()
    .min(100)
    .max(800)
    .multipleOf(100)
    .nullable()
    .optional(),
});

type RelationRow = {
  name: string | null;
};

type AccountRow = {
  id: string;
  role: string;
  first_name: string | null;
  surname: string | null;
  phone: string | null;
  level: number | null;
  school_id: string | null;
  faculty_id: string | null;
  department_id: string | null;
  must_change_password: boolean | null;
  created_at: string;
  schools: RelationRow | RelationRow[] | null;
  faculties: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

type ScopeIds = {
  schoolId: string;
  facultyId: string | null;
  departmentId: string | null;
  level: number | null;
};

type ParentAccess = {
  role: ParentRole;
  childRole: typeof CHILD_ROLE_BY_PARENT[ParentRole];
  schoolId: string | null;
  facultyId: string | null;
  departmentId: string | null;
};

function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
}

function isKnownParentRole(role: string): role is ParentRole {
  return role in CHILD_ROLE_BY_PARENT;
}

function getParentAccess(
  session: AuthSession,
): ParentAccess | null {
  if (
    !session?.user.id
    || session.user.provider !== 'supabase'
    || !isKnownParentRole(session.user.role)
  ) {
    return null;
  }

  return {
    role: session.user.role,
    childRole: CHILD_ROLE_BY_PARENT[session.user.role],
    schoolId: session.user.schoolId,
    facultyId: session.user.facultyId,
    departmentId: session.user.departmentId,
  };
}

function parentScopeError(
  parent: ParentAccess,
): string | null {
  if (parent.role === 'founder') {
    return null;
  }

  if (!parent.schoolId) {
    return 'Your account is missing a school scope.';
  }

  if (parent.role === 'school') {
    return null;
  }

  if (!parent.facultyId) {
    return 'Your account is missing a faculty scope.';
  }

  if (parent.role === 'faculty') {
    return null;
  }

  if (!parent.departmentId) {
    return 'Your account is missing a department scope.';
  }

  return null;
}

function resolveAccountScope(
  parent: ParentAccess,
  data: z.infer<typeof createAccountSchema>,
):
  | {
    ok: true;
    scope: ScopeIds;
  }
  | {
    ok: false;
    status: number;
    code: string;
    message: string;
  } {
  if (data.role !== parent.childRole) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message:
        `Your dashboard can only create ${parent.childRole} accounts.`,
    };
  }

  const requestedSchoolId = data.schoolId ?? null;
  const requestedFacultyId = data.facultyId ?? null;
  const requestedDepartmentId = data.departmentId ?? null;
  const requestedLevel = data.level ?? null;

  if (parent.role === 'founder') {
    if (!requestedSchoolId) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_SCOPE',
        message: 'Choose the school for this account.',
      };
    }

    if (requestedFacultyId || requestedDepartmentId || requestedLevel) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_SCOPE',
        message: 'A School account only needs a school.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId: requestedSchoolId,
        facultyId: null,
        departmentId: null,
        level: null,
      },
    };
  }

  if (
    requestedSchoolId
    && requestedSchoolId !== parent.schoolId
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'You can only create accounts in your own school.',
    };
  }

  if (parent.role === 'school') {
    if (!requestedFacultyId || requestedDepartmentId || requestedLevel) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_SCOPE',
        message: 'A Faculty account needs a school and faculty only.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId: parent.schoolId as string,
        facultyId: requestedFacultyId,
        departmentId: null,
        level: null,
      },
    };
  }

  if (
    requestedFacultyId
    && requestedFacultyId !== parent.facultyId
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'You can only create accounts in your own faculty.',
    };
  }

  if (parent.role === 'faculty') {
    if (!requestedDepartmentId || requestedLevel) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_SCOPE',
        message: 'An HOD account needs a department only.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId: parent.schoolId as string,
        facultyId: parent.facultyId as string,
        departmentId: requestedDepartmentId,
        level: null,
      },
    };
  }

  if (
    requestedDepartmentId
    && requestedDepartmentId !== parent.departmentId
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'You can only create accounts in your own department.',
    };
  }

  if (requestedLevel === null) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_SCOPE',
      message: 'A class governor account needs a level.',
    };
  }

  return {
    ok: true,
    scope: {
      schoolId: parent.schoolId as string,
      facultyId: parent.facultyId as string,
      departmentId: parent.departmentId as string,
      level: requestedLevel,
    },
  };
}

function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+';
  const all = `${upper}${lower}${digits}${symbols}`;
  const characters = [
    upper[randomInt(upper.length)],
    lower[randomInt(lower.length)],
    digits[randomInt(digits.length)],
    symbols[randomInt(symbols.length)],
  ];

  while (characters.length < 16) {
    characters.push(all[randomInt(all.length)]);
  }

  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    const current = characters[index];
    characters[index] = characters[swapIndex];
    characters[swapIndex] = current;
  }

  return characters.join('');
}

async function validateScope(
  config: {
    url: string;
    key: string;
  },
  scope: ScopeIds,
): Promise<boolean> {
  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
  };

  try {
    const schoolParams = new URLSearchParams({
      select: 'id',
      id: `eq.${scope.schoolId}`,
      is_active: 'eq.true',
      limit: '1',
    });
    const schoolResponse = await fetch(
      `${config.url}/rest/v1/schools?${schoolParams.toString()}`,
      {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!schoolResponse.ok) {
      return false;
    }

    const schools = (await schoolResponse.json()) as Array<{
      id: string;
    }>;

    if (schools.length === 0) {
      return false;
    }

    if (scope.facultyId) {
      const facultyParams = new URLSearchParams({
        select: 'id',
        id: `eq.${scope.facultyId}`,
        school_id: `eq.${scope.schoolId}`,
        is_active: 'eq.true',
        limit: '1',
      });
      const facultyResponse = await fetch(
        `${config.url}/rest/v1/faculties?${facultyParams.toString()}`,
        {
          headers,
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!facultyResponse.ok) {
        return false;
      }

      const faculties = (await facultyResponse.json()) as Array<{
        id: string;
      }>;

      if (faculties.length === 0) {
        return false;
      }
    }

    if (scope.departmentId) {
      const departmentParams = new URLSearchParams({
        select: 'id',
        id: `eq.${scope.departmentId}`,
        school_id: `eq.${scope.schoolId}`,
        faculty_id: `eq.${scope.facultyId}`,
        is_active: 'eq.true',
        limit: '1',
      });
      const departmentResponse = await fetch(
        `${config.url}/rest/v1/departments?${departmentParams.toString()}`,
        {
          headers,
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!departmentResponse.ok) {
        return false;
      }

      const departments = (await departmentResponse.json()) as Array<{
        id: string;
      }>;

      if (departments.length === 0) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

function mapAccount(row: AccountRow) {
  const firstName = row.first_name?.trim() ?? '';
  const surname = row.surname?.trim() ?? '';

  return {
    id: row.id,
    role: row.role,
    firstName,
    surname,
    name: [
      firstName,
      surname,
    ]
      .filter(Boolean)
      .join(' ')
      .trim(),
    phone: row.phone?.trim() ?? '',
    level: row.level,
    schoolId: row.school_id,
    school: relationName(row.schools),
    facultyId: row.faculty_id,
    faculty: relationName(row.faculties),
    departmentId: row.department_id,
    department: relationName(row.departments),
    mustChangePassword: row.must_change_password === true,
    createdAt: row.created_at,
  };
}

function getAccountAccess(session: AuthSession):
  | {
    ok: true;
    parent: ParentAccess;
  }
  | {
    ok: false;
    response: Response;
  } {
  if (!session?.user.id || session.user.provider !== 'supabase') {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHENTICATED',
        'Sign in to manage dashboard accounts.',
      ),
    };
  }

  const parent = getParentAccess(session);

  if (!parent) {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN',
        'Your role cannot manage dashboard accounts.',
      ),
    };
  }

  if (session.user.mustChangePassword) {
    return {
      ok: false,
      response: apiError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Change your temporary password before managing accounts.',
      ),
    };
  }

  const scopeError = parentScopeError(parent);

  if (scopeError) {
    return {
      ok: false,
      response: apiError(
        403,
        'FORBIDDEN_SCOPE',
        scopeError,
      ),
    };
  }

  return {
    ok: true,
    parent,
  };
}

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ACCOUNTS_NOT_CONFIGURED',
      'Admin accounts are not configured yet.',
    );
  }

  const session = await getSession();
  const access = getAccountAccess(session);

  if (!access.ok) {
    return access.response;
  }

  const {
    parent,
  } = access;
  const params = new URLSearchParams({
    select:
      'id,role,first_name,surname,phone,level,school_id,faculty_id,' +
      'department_id,must_change_password,created_at,' +
      'schools(name),faculties(name),departments(name)',
    role: `eq.${parent.childRole}`,
    order: 'created_at.desc',
    limit: '200',
  });

  if (parent.schoolId) {
    params.set('school_id', `eq.${parent.schoolId}`);
  }

  if (parent.facultyId) {
    params.set('faculty_id', `eq.${parent.facultyId}`);
  }

  if (parent.departmentId) {
    params.set('department_id', `eq.${parent.departmentId}`);
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/profiles?${params.toString()}`,
      {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ACCOUNTS_UNAVAILABLE',
      'Admin accounts are unavailable right now.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ACCOUNTS_QUERY_FAILED',
      'We could not load admin accounts.',
    );
  }

  const rows = (await response.json()) as AccountRow[];

  return Response.json(
    {
      accounts: rows.map(mapAccount),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ACCOUNTS_NOT_CONFIGURED',
      'Admin accounts are not configured yet.',
    );
  }

  const session = await getSession();
  const access = getAccountAccess(session);

  if (!access.ok) {
    return access.response;
  }

  const {
    parent,
  } = access;

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the account details and try again.',
    );
  }

  const parsed = createAccountSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the account details and try again.',
    );
  }

  const {
    data,
  } = parsed;
  const resolved = resolveAccountScope(parent, data);

  if (!resolved.ok) {
    return apiError(
      resolved.status,
      resolved.code,
      resolved.message,
    );
  }

  const scope = resolved.scope;
  const scopeValid = await validateScope(config, scope);

  if (!scopeValid) {
    return apiError(
      400,
      'INVALID_SCOPE',
      'The selected school, faculty or department is unavailable.',
    );
  }

  const temporaryPassword = generateTemporaryPassword();

  let createResponse: Response;

  try {
    createResponse = await fetch(
      `${config.url}/auth/v1/admin/users`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          password: temporaryPassword,
          email_confirm: true,
          user_metadata: {
            account_type: 'admin',
            first_name: data.firstName,
            surname: data.surname,
          },
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ACCOUNTS_UNAVAILABLE',
      'Admin accounts are unavailable right now.',
    );
  }

  if (createResponse.status === 422 || createResponse.status === 409) {
    return apiError(
      409,
      'EMAIL_EXISTS',
      'An account with this email already exists.',
    );
  }

  if (!createResponse.ok) {
    return apiError(
      502,
      'ACCOUNT_CREATE_FAILED',
      'We could not create the account. Please try again later.',
    );
  }

  const created = (await createResponse.json()) as {
    id?: string;
    user?: {
      id?: string;
    };
  };
  const userId = created.id ?? created.user?.id;

  if (!userId) {
    return apiError(
      502,
      'ACCOUNT_CREATE_FAILED',
      'We could not create the account. Please try again later.',
    );
  }

  let profileResponse: Response;

  try {
    profileResponse = await fetch(
      `${config.url}/rest/v1/profiles`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          id: userId,
          school_id: scope.schoolId,
          faculty_id: scope.facultyId,
          department_id: scope.departmentId,
          role: data.role,
          surname: data.surname,
          first_name: data.firstName,
          phone: data.phone,
          level: scope.level,
          must_change_password: true,
          enrollment_status: 'accepted',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    profileResponse = new Response(null, {
      status: 503,
    });
  }

  if (!profileResponse.ok) {
    try {
      await fetch(
        `${config.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: config.key,
            Authorization: `Bearer ${config.key}`,
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      // Best-effort rollback; the profile was never created.
    }

    return apiError(
      502,
      'ACCOUNT_CREATE_FAILED',
      'We could not create the account. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: scope.schoolId,
    actorRole: session!.user.role,
    actorId: (session as ActiveSession).user.id,
    action: 'account.created',
    summary: `Created dashboard account with role ${data.role}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'account.created',
      accountId: userId,
    });
  }

  return Response.json(
    {
      account: {
        id: userId,
        role: data.role,
        firstName: data.firstName,
        surname: data.surname,
        mustChangePassword: true,
      },
      temporaryPassword,
    },
    {
      status: 201,
    },
  );
}
