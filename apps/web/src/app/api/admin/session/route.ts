import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);

    return Number.isFinite(parsed.getTime())
      && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid date.');

const sessionInputSchema = z.object({
  name: z.string()
    .trim()
    .max(120)
    .optional(),
  semesterOneStartsOn: dateSchema,
  semesterOneEndsOn: dateSchema,
  semesterTwoStartsOn: dateSchema,
  semesterTwoEndsOn: dateSchema,
  nextStartsOn: dateSchema,
})
  .refine((value) => {
    return value.semesterOneEndsOn >= value.semesterOneStartsOn;
  }, {
    message: 'The first semester must end on or after it starts.',
    path: [
      'semesterOneEndsOn',
    ],
  })
  .refine((value) => {
    return value.semesterTwoStartsOn > value.semesterOneEndsOn;
  }, {
    message: 'The second semester must start after the first semester ends.',
    path: [
      'semesterTwoStartsOn',
    ],
  })
  .refine((value) => {
    return value.semesterTwoEndsOn >= value.semesterTwoStartsOn;
  }, {
    message: 'The second semester must end on or after it starts.',
    path: [
      'semesterTwoEndsOn',
    ],
  })
  .refine((value) => value.nextStartsOn > value.semesterTwoEndsOn, {
    message: 'The next session must start after the second semester ends.',
    path: [
      'nextStartsOn',
    ],
  });

type SessionRow = {
  id: string;
  name: string;
  ends_on: string;
  semester_one_starts_on: string | null;
  semester_one_ends_on: string | null;
  semester_two_starts_on: string | null;
  semester_two_ends_on: string | null;
  next_starts_on: string;
  status: string;
  updated_at: string;
};

function mapSession(row: SessionRow | null) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    endsOn: row.ends_on,
    semesterOneStartsOn: row.semester_one_starts_on ?? '',
    semesterOneEndsOn: row.semester_one_ends_on ?? '',
    semesterTwoStartsOn: row.semester_two_starts_on ?? '',
    semesterTwoEndsOn: row.semester_two_ends_on ?? '',
    nextStartsOn: row.next_starts_on,
    status: row.status,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'SESSION_NOT_CONFIGURED',
      'Academic sessions are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select:
      'id,name,ends_on,semester_one_starts_on,semester_one_ends_on,' +
      'semester_two_starts_on,semester_two_ends_on,next_starts_on,status,' +
      'updated_at',
    school_id: `eq.${access.schoolId}`,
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
    return apiError(
      503,
      'SESSION_UNAVAILABLE',
      'Academic session dates are unavailable right now.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'SESSION_QUERY_FAILED',
      'We could not load academic session dates.',
    );
  }

  const rows = (await response.json()) as SessionRow[];

  return Response.json(
    {
      session: mapSession(rows[0] ?? null),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function PUT(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'SESSION_NOT_CONFIGURED',
      'Academic sessions are not configured yet.',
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
      'Check the session dates and try again.',
    );
  }

  const parsed = sessionInputSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      parsed.error.issues[0]?.message ?? 'Check the session dates and try again.',
    );
  }

  const body = {
    school_id: access.schoolId,
    name: parsed.data.name || 'Current session',
    ends_on: parsed.data.semesterTwoEndsOn,
    semester_one_starts_on: parsed.data.semesterOneStartsOn,
    semester_one_ends_on: parsed.data.semesterOneEndsOn,
    semester_two_starts_on: parsed.data.semesterTwoStartsOn,
    semester_two_ends_on: parsed.data.semesterTwoEndsOn,
    next_starts_on: parsed.data.nextStartsOn,
    status: 'active',
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/academic_sessions` +
      '?on_conflict=school_id&select=id,name,ends_on,' +
      'semester_one_starts_on,semester_one_ends_on,' +
      'semester_two_starts_on,semester_two_ends_on,next_starts_on,' +
      'status,updated_at',
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation',
        }),
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'SESSION_UNAVAILABLE',
      'Academic session dates are unavailable right now.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'SESSION_UPDATE_FAILED',
      'We could not save academic session dates.',
    );
  }

  const rows = (await response.json()) as SessionRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'SESSION_UPDATE_FAILED',
      'We could not save academic session dates.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'academic_session.updated',
    summary:
      `Updated semester dates to ${row.semester_one_starts_on} - ` +
      `${row.semester_one_ends_on} and ${row.semester_two_starts_on} - ` +
      `${row.semester_two_ends_on}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'academic_session.updated',
      sessionId: row.id,
    });
  }

  return Response.json(
    {
      session: mapSession(row),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
