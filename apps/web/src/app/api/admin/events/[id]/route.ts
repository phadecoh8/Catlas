import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  requireContentPosterApi,
} from '@/lib/admin/content-route';
import {
  readSessionLock,
  scopeRowParams,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  EVENT_SELECT,
  cleanOptional,
  eventSchema,
  mapEvent,
  resolveEventLocation,
  type EventRow,
} from '@/lib/admin/content-records';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  destroyCloudinaryAsset,
} from '@/lib/cloudinary/server';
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
      'Events are not configured yet.',
    );
  }

  const access = await requireContentPosterApi();

  if (!access.ok) {
    return access.response;
  }

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(
      404,
      'EVENT_NOT_FOUND',
      'Event not found.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the event details and try again.',
    );
  }

  const parsed = eventSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the event details and try again.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const location = await resolveEventLocation(
    config,
    access.scope.schoolId,
    parsed.data,
  );

  if (!location.ok) {
    return apiError(
      400,
      'INVALID_LOCATION',
      'Choose a campus location in your school.',
    );
  }

  const existingParams = scopeRowParams(access.scope, id);

  existingParams.set('select', 'id,banner_public_id');
  existingParams.set('limit', '1');

  let existingResponse: Response;

  try {
    existingResponse = await fetch(
      `${config.url}/rest/v1/events?${existingParams.toString()}`,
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
      'Events are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'EVENT_UPDATE_FAILED',
      'We could not update the event. Please try again later.',
    );
  }

  const existingRows = (await existingResponse.json()) as Array<{
    id: string;
    banner_public_id?: string | null;
  }>;
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'EVENT_NOT_FOUND',
      'Event not found.',
    );
  }

  const params = scopeRowParams(access.scope, id);

  params.set('select', EVENT_SELECT);

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/events?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          title: parsed.data.title,
          description: cleanOptional(parsed.data.description),
          venue: cleanOptional(parsed.data.venue),
          banner_url: parsed.data.bannerUrl,
          banner_public_id: parsed.data.bannerPublicId,
          ...location.fields,
          starts_at: parsed.data.startsAt,
          ends_at: parsed.data.endsAt ?? null,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'CONTENT_UNAVAILABLE',
      'Events are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'EVENT_UPDATE_FAILED',
      'We could not update the event. Please try again later.',
    );
  }

  const rows = (await response.json()) as EventRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'EVENT_NOT_FOUND',
      'Event not found.',
    );
  }

  if (
    existing.banner_public_id
    && existing.banner_public_id !== row.banner_public_id
  ) {
    await destroyCloudinaryAsset(
      existing.banner_public_id,
      access.scope.schoolId,
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'event.updated',
    summary: `Updated event ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'event.updated',
      eventId: row.id,
    });
  }

  return Response.json(
    {
      event: mapEvent(row),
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
      'Events are not configured yet.',
    );
  }

  const access = await requireContentPosterApi();

  if (!access.ok) {
    return access.response;
  }

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(
      404,
      'EVENT_NOT_FOUND',
      'Event not found.',
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const params = scopeRowParams(access.scope, id);

  params.set('select', 'id,banner_public_id');

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/events?${params.toString()}`,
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
      'Events are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'EVENT_DELETE_FAILED',
      'We could not delete the event. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    id: string;
    banner_public_id?: string | null;
  }>;
  const deleted = rows[0];

  if (!deleted) {
    return apiError(
      404,
      'EVENT_NOT_FOUND',
      'Event not found.',
    );
  }

  if (deleted.banner_public_id) {
    await destroyCloudinaryAsset(
      deleted.banner_public_id,
      access.scope.schoolId,
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'event.deleted',
    summary: `Deleted event ${id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'event.deleted',
      eventId: id,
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
