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
  governorRowParams,
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  ASSIGNMENT_SELECT,
  assignmentSchema,
  cleanOptional,
  mapAssignment,
  type AssignmentRow,
} from '@/lib/admin/content-records';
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

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const idSchema = z.string()
  .uuid();

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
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

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(
      404,
      'ASSIGNMENT_NOT_FOUND',
      'Assignment not found.',
    );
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

  const params = governorRowParams(access.scope, id);

  params.set('select', ASSIGNMENT_SELECT);

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/assignments?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          course_code: parsed.data.courseCode,
          title: parsed.data.title,
          deadline_at: parsed.data.deadlineAt,
          submission_mode: parsed.data.submissionMode,
          submission_location_id: submissionLocationId,
          submission_details: isOnline
            ? parsed.data.submissionDetails?.trim() || null
            : null,
          notes: cleanOptional(parsed.data.notes),
        }),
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
      'ASSIGNMENT_UPDATE_FAILED',
      'We could not update the assignment. Please try again later.',
    );
  }

  const rows = (await response.json()) as AssignmentRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'ASSIGNMENT_NOT_FOUND',
      'Assignment not found.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'assignment.updated',
    summary: `Updated assignment ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'assignment.updated',
      assignmentId: row.id,
    });
  }

  return Response.json(
    {
      assignment: mapAssignment(row),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function DELETE(
  _request: Request,
  context: RouteContext,
) {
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

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(
      404,
      'ASSIGNMENT_NOT_FOUND',
      'Assignment not found.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const params = governorRowParams(access.scope, id);
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/assignments?${params.toString()}`,
      {
        method: 'DELETE',
        headers: adminRestHeaders(config, {
          Prefer: 'return=representation',
        }),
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
      'ASSIGNMENT_DELETE_FAILED',
      'We could not delete the assignment. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    id: string;
  }>;

  if (rows.length === 0) {
    return apiError(
      404,
      'ASSIGNMENT_NOT_FOUND',
      'Assignment not found.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'assignment.deleted',
    summary: `Deleted assignment ${id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'assignment.deleted',
      assignmentId: id,
    });
  }

  return Response.json(
    {
      deletedId: id,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
