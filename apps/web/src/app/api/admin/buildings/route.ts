import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  BUILDING_SELECT,
  adminRestHeaders,
  buildingInputSchema,
  buildingInsertBody,
  mapBuilding,
  type BuildingRow,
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
      'BUILDINGS_NOT_CONFIGURED',
      'Campus buildings are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: BUILDING_SELECT,
    school_id: `eq.${access.schoolId}`,
    order: 'name.asc,id.asc',
    limit: '500',
  });

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/buildings?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'BUILDINGS_UNAVAILABLE',
      'Campus buildings are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'BUILDINGS_QUERY_FAILED',
      'We could not load campus buildings. Please try again later.',
    );
  }

  const rows = (await response.json()) as BuildingRow[];

  return Response.json(
    {
      buildings: rows.map(mapBuilding),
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
      'BUILDINGS_NOT_CONFIGURED',
      'Campus buildings are not configured yet.',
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
      'Check the building details and try again.',
    );
  }

  const parsed = buildingInputSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the building details and try again.',
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/buildings`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(
          buildingInsertBody(access.schoolId, parsed.data),
        ),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'BUILDINGS_UNAVAILABLE',
      'Campus buildings are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'BUILDING_CREATE_FAILED',
      'We could not save the building. Please try again later.',
    );
  }

  const rows = (await response.json()) as BuildingRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'BUILDING_CREATE_FAILED',
      'We could not save the building. Please try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'building.created',
    summary: `Created building ${row.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'building.created',
      buildingId: row.id,
    });
  }

  return Response.json(
    {
      building: mapBuilding(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
