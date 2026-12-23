import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    locationId: string;
  }>;
};

async function placeExistsInSchool(
  config: SupabaseConfig,
  schoolId: string,
  placeId: string,
): Promise<
  | {
    ok: true;
    exists: boolean;
  }
  | {
    ok: false;
  }
> {
  const tables = [
    'buildings',
    'locations',
  ];

  for (const table of tables) {
    const params = new URLSearchParams({
      select: 'id',
      id: `eq.${placeId}`,
      school_id: `eq.${schoolId}`,
      limit: '1',
    });

    try {
      const response = await fetch(
        `${config.url}/rest/v1/${table}?${params.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!response.ok) {
        return {
          ok: false,
        };
      }

      const rows = (await response.json()) as Array<{
        id: string;
      }>;

      if (rows.length > 0) {
        return {
          ok: true,
          exists: true,
        };
      }
    } catch {
      return {
        ok: false,
      };
    }
  }

  return {
    ok: true,
    exists: false,
  };
}

async function readPlaceId(context: RouteContext): Promise<string | null> {
  const {
    locationId,
  } = await context.params;
  const parsed = z.string()
    .uuid()
    .safeParse(locationId);

  return parsed.success ? parsed.data : null;
}

export async function GET(
  _request: Request,
  context: RouteContext,
) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'BOOKMARKS_NOT_CONFIGURED',
      'Saved places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const placeId = await readPlaceId(context);

  if (!placeId) {
    return apiError(404, 'PLACE_NOT_FOUND', 'Campus place not found.');
  }

  const params = new URLSearchParams({
    select: 'location_id',
    school_id: `eq.${access.schoolId}`,
    user_id: `eq.${access.userId}`,
    location_id: `eq.${placeId}`,
    limit: '1',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/bookmarks?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'BOOKMARKS_UNAVAILABLE',
      'Saved places are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'BOOKMARKS_QUERY_FAILED',
      'We could not check saved places. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    location_id: string;
  }>;

  return Response.json(
    {
      saved: rows.length > 0,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function PUT(
  _request: Request,
  context: RouteContext,
) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'BOOKMARKS_NOT_CONFIGURED',
      'Saved places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const placeId = await readPlaceId(context);

  if (!placeId) {
    return apiError(404, 'PLACE_NOT_FOUND', 'Campus place not found.');
  }

  const exists = await placeExistsInSchool(
    config,
    access.schoolId,
    placeId,
  );

  if (!exists.ok) {
    return apiError(
      503,
      'BOOKMARKS_UNAVAILABLE',
      'Saved places are unavailable right now. Try again shortly.',
    );
  }

  if (!exists.exists) {
    return apiError(404, 'PLACE_NOT_FOUND', 'Campus place not found.');
  }

  const response = await fetch(
    `${config.url}/rest/v1/bookmarks?on_conflict=user_id,location_id`,
    {
      method: 'POST',
      headers: adminRestHeaders(config, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify({
        user_id: access.userId,
        location_id: placeId,
        school_id: access.schoolId,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    },
  ).catch(() => null);

  if (!response) {
    return apiError(
      503,
      'BOOKMARKS_UNAVAILABLE',
      'Saved places are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'BOOKMARK_SAVE_FAILED',
      'We could not save this place. Please try again later.',
    );
  }

  return Response.json(
    {
      saved: true,
    },
    {
      status: 201,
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
      'BOOKMARKS_NOT_CONFIGURED',
      'Saved places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const placeId = await readPlaceId(context);

  if (!placeId) {
    return apiError(404, 'PLACE_NOT_FOUND', 'Campus place not found.');
  }

  const params = new URLSearchParams({
    location_id: `eq.${placeId}`,
    school_id: `eq.${access.schoolId}`,
    user_id: `eq.${access.userId}`,
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/bookmarks?${params.toString()}`,
      {
        method: 'DELETE',
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'BOOKMARKS_UNAVAILABLE',
      'Saved places are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'BOOKMARK_DELETE_FAILED',
      'We could not remove this saved place. Please try again later.',
    );
  }

  return Response.json(
    {
      saved: false,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
