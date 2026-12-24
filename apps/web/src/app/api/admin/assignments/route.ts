import {
  apiError,
} from '@/lib/api/errors';
import {
  ASSIGNMENT_SELECT,
  assignmentSchema,
  mapAssignment,
  type AssignmentRow,
} from '@/lib/admin/content-records';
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

  const isOnline = parsed.data.submissionMode === 'online';
  const submissionLocationId = isOnline
    ? null
    : parsed.data.submissionLocationId ?? null;
  const locationOk = await ensureSchoolLocation(
    config,
    submissionLocationId,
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
    submission_mode: parsed.data.submissionMode,
    submission_location_id: submissionLocationId,
    submission_details: isOnline
      ? parsed.data.submissionDetails?.trim() || null
      : null,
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
