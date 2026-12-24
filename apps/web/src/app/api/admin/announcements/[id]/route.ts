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
  ANNOUNCEMENT_SELECT,
  announcementSchema,
  mapAnnouncement,
  type AnnouncementRow,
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
      'Announcements are not configured yet.',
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
      'ANNOUNCEMENT_NOT_FOUND',
      'Announcement not found.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the announcement details and try again.',
    );
  }

  const parsed = announcementSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the announcement details and try again.',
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

  params.set('select', ANNOUNCEMENT_SELECT);

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/announcements?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(parsed.data),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'CONTENT_UNAVAILABLE',
      'Announcements are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ANNOUNCEMENT_UPDATE_FAILED',
      'We could not update the announcement. Please try again later.',
    );
  }

  const rows = (await response.json()) as AnnouncementRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'ANNOUNCEMENT_NOT_FOUND',
      'Announcement not found.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'announcement.updated',
    summary: `Updated announcement ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'announcement.updated',
      announcementId: row.id,
    });
  }

  return Response.json(
    {
      announcement: mapAnnouncement(row),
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
      'Announcements are not configured yet.',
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
      'ANNOUNCEMENT_NOT_FOUND',
      'Announcement not found.',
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
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/announcements?${params.toString()}`,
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
      'Announcements are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ANNOUNCEMENT_DELETE_FAILED',
      'We could not delete the announcement. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    id: string;
  }>;

  if (rows.length === 0) {
    return apiError(
      404,
      'ANNOUNCEMENT_NOT_FOUND',
      'Announcement not found.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'announcement.deleted',
    summary: `Deleted announcement ${id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'announcement.deleted',
      announcementId: id,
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
