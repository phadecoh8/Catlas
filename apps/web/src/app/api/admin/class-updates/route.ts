import {
  apiError,
} from '@/lib/api/errors';
import {
  requireGovernorApi,
} from '@/lib/admin/content-route';
import {
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  CLASS_UPDATE_SELECT,
  classUpdateBody,
  classUpdateSchema,
  ensureSchoolLocation,
  mapClassUpdate,
  type ClassUpdateRow,
} from '@/lib/admin/classes';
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
      'Class updates are not configured yet.',
    );
  }

  const access = await requireGovernorApi();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: CLASS_UPDATE_SELECT,
    school_id: `eq.${access.scope.schoolId}`,
    department_id: `eq.${access.scope.departmentId}`,
    level: `eq.${access.scope.level}`,
    order: 'starts_at.asc,id.asc',
    limit: '100',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/class_updates?${params.toString()}`,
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
      'Class updates are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'CONTENT_QUERY_FAILED',
      'We could not load class updates. Please try again later.',
    );
  }

  const rows = (await response.json()) as ClassUpdateRow[];

  return Response.json(
    {
      classUpdates: rows.map(mapClassUpdate),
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
      'Class updates are not configured yet.',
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
      'Check the class details and try again.',
    );
  }

  const parsed = classUpdateSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the class details and try again.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const isMoved = parsed.data.status === 'moved';
  const [locationOk, previousLocationOk] = await Promise.all([
    ensureSchoolLocation(
      config,
      parsed.data.locationId ?? null,
      access.scope.schoolId,
    ),
    ensureSchoolLocation(
      config,
      isMoved ? parsed.data.previousLocationId ?? null : null,
      access.scope.schoolId,
    ),
  ]);

  if (!locationOk || !previousLocationOk) {
    return apiError(
      400,
      'INVALID_LOCATION',
      'Choose a campus location in your school.',
    );
  }

  const body = {
    ...classUpdateBody(parsed.data, access.scope),
    posted_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/class_updates?select=${CLASS_UPDATE_SELECT}`,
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
      'Class updates are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'CLASS_CREATE_FAILED',
      'We could not save the class update. Please try again later.',
    );
  }

  const rows = (await response.json()) as ClassUpdateRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'CLASS_CREATE_FAILED',
      'We could not save the class update. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'class_update.created',
    summary: `Posted class update ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'class_update.created',
      classUpdateId: row.id,
    });
  }

  return Response.json(
    {
      classUpdate: mapClassUpdate(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
