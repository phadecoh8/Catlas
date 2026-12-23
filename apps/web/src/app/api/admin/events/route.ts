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
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const eventSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  description: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
  venue: z.string()
    .trim()
    .max(160)
    .optional()
    .nullable(),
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
})
  .refine((value) => {
    if (!value.endsAt) {
      return true;
    }

    return Date.parse(value.endsAt) > Date.parse(value.startsAt);
  }, {
    message: 'The event must end after it starts.',
    path: [
      'endsAt',
    ],
  });

type EventRow = {
  id: string;
  scope: string;
  title: string;
  description: string | null;
  venue: string | null;
  starts_at: string;
  ends_at: string | null;
  author_role: string;
  created_at: string;
  updated_at: string;
};

function mapEvent(row: EventRow) {
  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    description: row.description?.trim() ?? '',
    venue: row.venue?.trim() ?? '',
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    authorRole: row.author_role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function cleanOptional(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed || null;
}

export async function GET() {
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

  const params = scopeQueryParams(access.scope);

  params.set(
    'select',
    'id,scope,title,description,venue,starts_at,ends_at,' +
    'author_role,created_at,updated_at',
  );
  params.set('order', 'starts_at.asc,id.asc');

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/events?${params.toString()}`,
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

  if (!response.ok) {
    return apiError(
      502,
      'CONTENT_QUERY_FAILED',
      'We could not load events. Please try again later.',
    );
  }

  const rows = (await response.json()) as EventRow[];

  return Response.json(
    {
      events: rows.map(mapEvent),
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
      'Events are not configured yet.',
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

  const body = {
    ...scopeInsertFields(access.scope),
    title: parsed.data.title,
    description: cleanOptional(parsed.data.description),
    venue: cleanOptional(parsed.data.venue),
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt ?? null,
    posted_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/events?select=*`,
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
      'Events are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'EVENT_CREATE_FAILED',
      'We could not save the event. Please try again later.',
    );
  }

  const rows = (await response.json()) as EventRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'EVENT_CREATE_FAILED',
      'We could not save the event. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'event.created',
    summary: `Posted event ${row.id}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'event.created',
      eventId: row.id,
    });
  }

  return Response.json(
    {
      event: mapEvent(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
