import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
  relationName,
  type RelationRow,
} from '@/lib/admin/places';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  status: z.enum([
    'pending',
    'accepted',
    'declined',
  ])
    .default('pending'),
});

const reviewSchema = z.object({
  studentId: z.string()
    .uuid(),
  status: z.enum([
    'accepted',
    'declined',
  ]),
});

type EnrollmentRow = {
  id: string;
  first_name: string | null;
  surname: string | null;
  matric_no: string | null;
  jamb_reg_no: string | null;
  phone: string | null;
  level: number | null;
  enrollment_status: string;
  created_at: string;
  reviewed_at: string | null;
  faculties: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

async function countStatus(
  config: SupabaseConfig,
  schoolId: string,
  status: string,
): Promise<number | null> {
  const params = new URLSearchParams({
    select: 'id',
    school_id: `eq.${schoolId}`,
    role: 'eq.student',
    enrollment_status: `eq.${status}`,
    limit: '1',
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/profiles?${params.toString()}`,
      {
        method: 'HEAD',
        headers: adminRestHeaders(config, {
          Prefer: 'count=exact',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    const range = response.headers.get('content-range');
    const total = range?.split('/')[1];

    if (!total || total === '*') {
      return null;
    }

    const count = Number.parseInt(total, 10);

    return Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

function mapEnrollment(row: EnrollmentRow) {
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
    jambRegNo: row.jamb_reg_no?.trim() ?? '',
    phone: row.phone?.trim() ?? '',
    level: row.level,
    faculty: relationName(row.faculties),
    department: relationName(row.departments),
    status: row.enrollment_status,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  };
}

export async function GET(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ENROLLMENT_NOT_CONFIGURED',
      'Enrollment review is not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    status: url.searchParams.get('status') ?? undefined,
  });

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose a valid enrollment status.',
    );
  }

  const status = parsed.data.status;
  const listParams = new URLSearchParams({
    select:
      'id,first_name,surname,matric_no,jamb_reg_no,phone,level,' +
      'enrollment_status,created_at,reviewed_at,faculties(name),' +
      'departments(name)',
    school_id: `eq.${access.schoolId}`,
    role: 'eq.student',
    enrollment_status: `eq.${status}`,
    order: 'created_at.desc',
    limit: '200',
  });
  const [pending, accepted, declined, listResponse] = await Promise.all([
    countStatus(config, access.schoolId, 'pending'),
    countStatus(config, access.schoolId, 'accepted'),
    countStatus(config, access.schoolId, 'declined'),
    fetch(
      `${config.url}/rest/v1/profiles?${listParams.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    ).catch(() => null),
  ]);

  if (
    pending === null
    || accepted === null
    || declined === null
    || !listResponse
    || !listResponse.ok
  ) {
    return apiError(
      502,
      'ENROLLMENT_QUERY_FAILED',
      'We could not load enrollment records.',
    );
  }

  const rows = (await listResponse.json()) as EnrollmentRow[];

  return Response.json(
    {
      counts: {
        pending,
        accepted,
        declined,
      },
      items: rows.map(mapEnrollment),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function PATCH(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ENROLLMENT_NOT_CONFIGURED',
      'Enrollment review is not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the review decision and try again.',
    );
  }

  const parsed = reviewSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the review decision and try again.',
    );
  }

  const {
    studentId,
    status,
  } = parsed.data;
  const params = new URLSearchParams({
    id: `eq.${studentId}`,
    school_id: `eq.${access.schoolId}`,
    role: 'eq.student',
    select:
      'id,first_name,surname,matric_no,jamb_reg_no,phone,level,' +
      'enrollment_status,created_at,reviewed_at,faculties(name),' +
      'departments(name)',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/profiles?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          enrollment_status: status,
          reviewed_by: access.session.user.id,
          reviewed_at: new Date().toISOString(),
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ENROLLMENT_UNAVAILABLE',
      'Enrollment review is unavailable right now.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ENROLLMENT_UPDATE_FAILED',
      'We could not save the enrollment decision.',
    );
  }

  const rows = (await response.json()) as EnrollmentRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'ENROLLMENT_NOT_FOUND',
      'This student enrollment was not found in your school.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'enrollment',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: status === 'accepted'
      ? 'enrollment.accepted'
      : 'enrollment.declined',
    summary: status === 'accepted'
      ? 'Accepted a student enrollment'
      : 'Declined a student enrollment',
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'enrollment.reviewed',
      studentId: row.id,
    });
  }

  return Response.json(
    {
      item: mapEnrollment(row),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
