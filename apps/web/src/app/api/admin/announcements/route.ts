import {
  apiError,
} from '@/lib/api/errors';
import {
  requireContentPosterApi,
} from '@/lib/admin/content-route';
import {
  readSessionLock,
  scopeInsertFields,
  scopeQueryParams,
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

export async function GET() {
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

  const params = scopeQueryParams(access.scope);

  params.set('select', ANNOUNCEMENT_SELECT);

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/announcements?${params.toString()}`,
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
      'Announcements are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'CONTENT_QUERY_FAILED',
      'We could not load announcements. Please try again later.',
    );
  }

  const rows = (await response.json()) as AnnouncementRow[];

  return Response.json(
    {
      announcements: rows.map(mapAnnouncement),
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
      'Announcements are not configured yet.',
    );
  }

  const access = await requireContentPosterApi();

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

  const body = {
    ...scopeInsertFields(access.scope),
    title: parsed.data.title,
    body: parsed.data.body,
    ends_on: parsed.data.endsOn,
    banner_url: parsed.data.bannerUrl,
    banner_public_id: parsed.data.bannerPublicId,
    posted_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/announcements?select=${ANNOUNCEMENT_SELECT}`,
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
      'Announcements are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ANNOUNCEMENT_CREATE_FAILED',
      'We could not save the announcement. Please try again later.',
    );
  }

  const rows = (await response.json()) as AnnouncementRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'ANNOUNCEMENT_CREATE_FAILED',
      'We could not save the announcement. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'announcement.created',
    summary: `Posted announcement ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'announcement.created',
      announcementId: row.id,
    });
  }

  return Response.json(
    {
      announcement: mapAnnouncement(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
