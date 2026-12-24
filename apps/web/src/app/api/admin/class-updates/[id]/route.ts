import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  requireGovernorApi,
} from '@/lib/admin/content-route';
import {
  governorRowParams,
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  CLASS_UPDATE_SELECT,
  cleanOptional,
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

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const idSchema = z.string()
  .uuid();

const classPatchSchema = z.object({
  courseCode: z.string()
    .trim()
    .min(1)
    .max(30)
    .optional(),
  courseTitle: z.string()
    .trim()
    .min(1)
    .max(160)
    .optional(),
  venue: z.string()
    .trim()
    .min(1)
    .max(160),
  locationId: z.string()
    .uuid()
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  startsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
  endsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  status: z.enum([
    'scheduled',
    'cancelled',
    'moved',
  ]),
  previousStartsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  previousEndsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  previousVenue: z.string()
    .trim()
    .max(160)
    .optional()
    .nullable(),
  previousLocationId: z.string()
    .uuid()
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  notes: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
})
  .refine((value) => {
    if (!value.endsAt) {
      return true;
    }

    return Date.parse(value.endsAt) > Date.parse(value.startsAt);
  }, {
    message: 'The class must end after it starts.',
    path: [
      'endsAt',
    ],
  })
  .refine((value) => {
    if (value.status !== 'moved') {
      return true;
    }

    return Boolean(value.previousVenue || value.previousStartsAt);
  }, {
    message: 'A moved class needs its previous venue or time.',
    path: [
      'previousVenue',
    ],
  });

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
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

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(404, 'CLASS_UPDATE_NOT_FOUND', 'Class update not found.');
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the class update and try again.',
    );
  }

  const parsed = classPatchSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the class update and try again.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const locationId = parsed.data.locationId ?? null;
  const isMoved = parsed.data.status === 'moved';
  const previousLocationId = isMoved
    ? parsed.data.previousLocationId ?? null
    : null;
  const [locationOk, previousLocationOk] = await Promise.all([
    ensureSchoolLocation(config, locationId, access.scope.schoolId),
    ensureSchoolLocation(
      config,
      previousLocationId,
      access.scope.schoolId,
    ),
  ]);

  if (!locationOk || !previousLocationOk) {
    return apiError(
      400,
      'INVALID_LOCATION',
      'Choose a campus location from your school.',
    );
  }

  const params = governorRowParams(access.scope, id);

  params.set('select', CLASS_UPDATE_SELECT);

  const body: Record<string, unknown> = {
    venue: parsed.data.venue,
    location_id: locationId,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt ?? null,
    status: parsed.data.status,
    previous_starts_at: isMoved
      ? parsed.data.previousStartsAt ?? null
      : null,
    previous_ends_at: isMoved
      ? parsed.data.previousEndsAt ?? null
      : null,
    previous_venue: isMoved
      ? cleanOptional(parsed.data.previousVenue)
      : null,
    previous_location_id: previousLocationId,
    notes: cleanOptional(parsed.data.notes),
  };

  if (parsed.data.courseCode !== undefined) {
    body.course_code = parsed.data.courseCode;
  }

  if (parsed.data.courseTitle !== undefined) {
    body.course_title = parsed.data.courseTitle;
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/class_updates?${params.toString()}`,
      {
        method: 'PATCH',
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
      'CLASS_UPDATE_FAILED',
      'We could not update the class. Please try again later.',
    );
  }

  const rows = (await response.json()) as ClassUpdateRow[];
  const row = rows[0];

  if (!row) {
    return apiError(404, 'CLASS_UPDATE_NOT_FOUND', 'Class update not found.');
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'class_update.updated',
    summary: `Updated class update ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'class_update.updated',
      classUpdateId: row.id,
    });
  }

  return Response.json(
    {
      classUpdateId: row.id,
      classUpdate: mapClassUpdate(row),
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
      'Class updates are not configured yet.',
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
    return apiError(404, 'CLASS_UPDATE_NOT_FOUND', 'Class update not found.');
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
      `${config.url}/rest/v1/class_updates?${params.toString()}`,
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
      'Class updates are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'CLASS_DELETE_FAILED',
      'We could not delete the class update. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    id: string;
  }>;

  if (rows.length === 0) {
    return apiError(404, 'CLASS_UPDATE_NOT_FOUND', 'Class update not found.');
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'class_update.deleted',
    summary: `Deleted class update ${id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'class_update.deleted',
      classUpdateId: id,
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
