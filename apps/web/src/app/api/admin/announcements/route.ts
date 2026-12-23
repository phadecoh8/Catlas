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
  scopeInsertFields,
  scopeQueryParams,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  adminRestHeaders,
  relationName,
  type RelationRow,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const announcementSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  body: z.string()
    .trim()
    .min(1)
    .max(4000),
});

type AnnouncementRow = {
  id: string;
  scope: string;
  title: string;
  body: string;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  created_at: string;
  updated_at: string;
  faculties: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

function mapAnnouncement(row: AnnouncementRow) {
  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    body: row.body,
    authorRole: row.author_role,
    facultyId: row.faculty_id,
    facultyName: relationName(row.faculties),
    departmentId: row.department_id,
    departmentName: relationName(row.departments),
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
      'Announcements are not configured yet.',
    );
  }

  const access = await requireContentPosterApi();

  if (!access.ok) {
    return access.response;
  }

  const params = scopeQueryParams(access.scope);

  params.set(
    'select',
    'id,scope,title,body,author_role,faculty_id,department_id,' +
    'created_at,updated_at,faculties(name),departments(name)',
  );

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
    ...parsed.data,
    posted_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/announcements?select=*`,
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
