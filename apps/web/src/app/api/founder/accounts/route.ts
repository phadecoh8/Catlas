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

const accountRoleSchema = z.enum([
  'vc',
  'dean',
  'hod',
  'committee',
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
    .uuid(),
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

function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
}

function isFounder(session: AuthSession): session is ActiveSession {
  return (
    session?.user.role === 'founder'
    && session.user.provider === 'supabase'
    && Boolean(session.user.id)
  );
}

function resolveAccountScope(data: {
  role: z.infer<typeof accountRoleSchema>;
  schoolId: string;
  facultyId?: string | null;
  departmentId?: string | null;
  level?: number | null;
}):
  | {
    ok: true;
    scope: ScopeIds;
  }
  | {
    ok: false;
    message: string;
  } {
  const {
    role, schoolId,
  } = data;
  const facultyId = data.facultyId ?? null;
  const departmentId = data.departmentId ?? null;
  const level = data.level ?? null;

  if (role === 'vc') {
    if (facultyId || departmentId || level !== null) {
      return {
        ok: false,
        message: 'A Vice-Chancellor account only needs a school.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId,
        facultyId: null,
        departmentId: null,
        level: null,
      },
    };
  }

  if (role === 'dean') {
    if (!facultyId || departmentId || level !== null) {
      return {
        ok: false,
        message: 'A Dean account needs a school and faculty only.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId,
        facultyId,
        departmentId: null,
        level: null,
      },
    };
  }

  if (role === 'hod' || role === 'committee') {
    if (!facultyId || !departmentId || level !== null) {
      return {
        ok: false,
        message: 'A department account needs a school, faculty and department.',
      };
    }

    return {
      ok: true,
      scope: {
        schoolId,
        facultyId,
        departmentId,
        level: null,
      },
    };
  }

  if (!facultyId || !departmentId || level === null) {
    return {
      ok: false,
      message: 'A class governor account needs a school, faculty, department and level.',
    };
  }

  return {
    ok: true,
    scope: {
      schoolId,
      facultyId,
      departmentId,
      level,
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

  if (!isFounder(session)) {
    return apiError(
      403,
      'FORBIDDEN',
      'Founder sign-in is required.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before managing accounts.',
    );
  }

  const params = new URLSearchParams({
    select:
      'id,role,first_name,surname,phone,level,school_id,faculty_id,' +
      'department_id,must_change_password,created_at,' +
      'schools(name),faculties(name),departments(name)',
    role: 'neq.student',
    order: 'created_at.desc',
    limit: '200',
  });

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

  if (!isFounder(session)) {
    return apiError(
      403,
      'FORBIDDEN',
      'Founder sign-in is required.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before managing accounts.',
    );
  }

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
  const resolved = resolveAccountScope(data);

  if (!resolved.ok) {
    return apiError(
      400,
      'INVALID_SCOPE',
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
    actorRole: session.user.role,
    actorId: session.user.id,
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
