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
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  ensureSchoolLocation,
} from '@/lib/admin/classes';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const classPatchSchema = z.object({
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

  if (!z.string().uuid()
    .safeParse(id).success) {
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

  const params = new URLSearchParams({
    id: `eq.${id}`,
    school_id: `eq.${access.scope.schoolId}`,
    department_id: `eq.${access.scope.departmentId}`,
    level: `eq.${access.scope.level}`,
  });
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
        body: JSON.stringify({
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
            ? parsed.data.previousVenue?.trim() || null
            : null,
          previous_location_id: previousLocationId,
          notes: parsed.data.notes?.trim() || null,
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
      'CLASS_UPDATE_FAILED',
      'We could not update the class. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    id: string;
  }>;
  const row = rows[0];

  if (!row) {
    return apiError(404, 'CLASS_UPDATE_NOT_FOUND', 'Class update not found.');
  }

  return Response.json(
    {
      classUpdateId: row.id,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
