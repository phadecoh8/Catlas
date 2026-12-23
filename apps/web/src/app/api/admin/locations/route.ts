import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  LOCATION_SELECT,
  adminRestHeaders,
  locationInputSchema,
  locationInsertBody,
  mapLocation,
  type LocationRow,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type BuildingOptionRow = {
  id: string;
  name: string | null;
};

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'LOCATIONS_NOT_CONFIGURED',
      'Campus locations are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: LOCATION_SELECT,
    school_id: `eq.${access.schoolId}`,
    order: 'name.asc,id.asc',
    limit: '500',
  });

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/locations?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'LOCATIONS_QUERY_FAILED',
      'We could not load campus locations. Please try again later.',
    );
  }

  const rows = (await response.json()) as LocationRow[];

  return Response.json(
    {
      locations: rows.map(mapLocation),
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
      'LOCATIONS_NOT_CONFIGURED',
      'Campus locations are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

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
      'Check the location details and try again.',
    );
  }

  const parsed = locationInputSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the location details and try again.',
    );
  }

  const buildingParams = new URLSearchParams({
    select: 'id,name',
    id: `eq.${parsed.data.buildingId}`,
    school_id: `eq.${access.schoolId}`,
    limit: '1',
  });
  let buildingResponse: Response;

  try {
    buildingResponse = await fetch(
      `${config.url}/rest/v1/buildings?${buildingParams.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!buildingResponse.ok) {
    return apiError(
      502,
      'LOCATION_CREATE_FAILED',
      'We could not save the location. Please try again later.',
    );
  }

  const buildingRows =
    (await buildingResponse.json()) as BuildingOptionRow[];
  const building = buildingRows[0];

  if (!building) {
    return apiError(
      400,
      'INVALID_BUILDING',
      'Choose a building in your school.',
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/locations`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(
          locationInsertBody(access.schoolId, parsed.data),
        ),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'LOCATION_CREATE_FAILED',
      'We could not save the location. Please try again later.',
    );
  }

  const rows = (await response.json()) as LocationRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'LOCATION_CREATE_FAILED',
      'We could not save the location. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'location.created',
    summary: `Created location ${row.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'location.created',
      locationId: row.id,
    });
  }

  return Response.json(
    {
      location: mapLocation({
        ...row,
        buildings: {
          name: building.name,
        },
      }),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
