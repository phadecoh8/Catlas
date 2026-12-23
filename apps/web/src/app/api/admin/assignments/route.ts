import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  ensureSchoolLocation,
} from '@/lib/admin/classes';
import {
  requireGovernorApi,
} from '@/lib/admin/content-route';
import {
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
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

const assignmentSchema = z.object({
  courseCode: z.string()
    .trim()
    .min(1)
    .max(30),
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  deadlineAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
  submissionLocationId: z.string()
    .uuid()
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  notes: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
});

type AssignmentRow = {
  id: string;
  course_code: string;
  title: string;
  deadline_at: string;
  submission_location_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

const ASSIGNMENT_SELECT =
  'id,course_code,title,deadline_at,submission_location_id,' +
  'notes,created_at,updated_at';

function mapAssignment(row: AssignmentRow) {
  return {
    id: row.id,
    courseCode: row.course_code,
    title: row.title,
    deadlineAt: row.deadline_at,
    submissionLocationId: row.submission_location_id,
    notes: row.notes?.trim() ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'CONTENT_NOT_CONFIGURED',
      'Assignments are not configured yet.',
    );
  }

  const access = await requireGovernorApi();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: ASSIGNMENT_SELECT,
    school_id: `eq.${access.scope.schoolId}`,
    department_id: `eq.${access.scope.departmentId}`,
    level: `eq.${access.scope.level}`,
    order: 'deadline_at.asc,id.asc',
    limit: '100',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/assignments?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'CONTENT_UNAVAILABLE',
      'Assignments are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'CONTENT_QUERY_FAILED',
      'We could not load assignments. Please try again later.',
    );
  }

  const rows = (await response.json()) as AssignmentRow[];

  return Response.json(
    {
      assignments: rows.map(mapAssignment),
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
      'CONTENT_NOT_CONFIGURED',
      'Assignments are not configured yet.',
    );
  }

  const access = await requireGovernorApi();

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
      'Check the assignment details and try again.',
    );
  }

  const parsed = assignmentSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the assignment details and try again.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const locationOk = await ensureSchoolLocation(
    config,
    parsed.data.submissionLocationId ?? null,
    access.scope.schoolId,
  );

  if (!locationOk) {
    return apiError(
      400,
      'INVALID_LOCATION',
      'Choose a campus location in your school.',
    );
  }

  const body = {
    school_id: access.scope.schoolId,
    faculty_id: access.scope.facultyId,
    department_id: access.scope.departmentId,
    level: access.scope.level,
    course_code: parsed.data.courseCode,
    title: parsed.data.title,
    deadline_at: parsed.data.deadlineAt,
    submission_location_id: parsed.data.submissionLocationId ?? null,
    notes: parsed.data.notes?.trim() || null,
    posted_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/assignments?select=${ASSIGNMENT_SELECT}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'CONTENT_UNAVAILABLE',
      'Assignments are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ASSIGNMENT_CREATE_FAILED',
      'We could not save the assignment. Please try again later.',
    );
  }

  const rows = (await response.json()) as AssignmentRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'ASSIGNMENT_CREATE_FAILED',
      'We could not save the assignment. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'assignment.created',
    summary: `Posted assignment ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'assignment.created',
      assignmentId: row.id,
    });
  }

  return Response.json(
    {
      assignment: mapAssignment(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
