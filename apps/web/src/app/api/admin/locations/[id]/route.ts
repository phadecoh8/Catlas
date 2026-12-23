import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  adminRestHeaders,
  locationInputSchema,
  locationUpdateBody,
  mapLocation,
  placeIdSchema,
  type LocationRow,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  destroyCloudinaryAsset,
} from '@/lib/cloudinary/server';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type ExistingLocation = {
  id: string;
  name: string;
  photo_public_id: string | null;
};

type BuildingOptionRow = {
  id: string;
  name: string | null;
};

async function fetchExistingLocation(
  config: SupabaseConfig,
  schoolId: string,
  locationId: string,
) {
  const params = new URLSearchParams({
    select: 'id,name,photo_public_id',
    id: `eq.${locationId}`,
    school_id: `eq.${schoolId}`,
    limit: '1',
  });

  return fetch(
    `${config.url}/rest/v1/locations?${params.toString()}`,
    {
      headers: adminRestHeaders(config),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    },
  );
}

async function fetchSchoolBuilding(
  config: SupabaseConfig,
  schoolId: string,
  buildingId: string,
) {
  const params = new URLSearchParams({
    select: 'id,name',
    id: `eq.${buildingId}`,
    school_id: `eq.${schoolId}`,
    limit: '1',
  });

  return fetch(
    `${config.url}/rest/v1/buildings?${params.toString()}`,
    {
      headers: adminRestHeaders(config),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    },
  );
}

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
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

  const {
    id,
  } = await context.params;
  const parsedId = placeIdSchema.safeParse(id);

  if (!parsedId.success) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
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

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingLocation(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'LOCATIONS_QUERY_FAILED',
      'We could not update the location. Please try again later.',
    );
  }

  const existingRows = (await existingResponse.json()) as ExistingLocation[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
  }

  let buildingResponse: Response;

  try {
    buildingResponse = await fetchSchoolBuilding(
      config,
      access.schoolId,
      parsed.data.buildingId,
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
      'LOCATION_UPDATE_FAILED',
      'We could not update the location. Please try again later.',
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

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    school_id: `eq.${access.schoolId}`,
  });
  let updateResponse: Response;

  try {
    updateResponse = await fetch(
      `${config.url}/rest/v1/locations?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(locationUpdateBody(parsed.data)),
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

  if (!updateResponse.ok) {
    return apiError(
      502,
      'LOCATION_UPDATE_FAILED',
      'We could not update the location. Please try again later.',
    );
  }

  const rows = (await updateResponse.json()) as LocationRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
  }

  if (
    existing.photo_public_id
    && existing.photo_public_id !== row.photo_public_id
  ) {
    await destroyCloudinaryAsset(
      existing.photo_public_id,
      access.schoolId,
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'location.updated',
    summary: `Updated location ${row.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'location.updated',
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
      'LOCATIONS_NOT_CONFIGURED',
      'Campus locations are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const {
    id,
  } = await context.params;
  const parsedId = placeIdSchema.safeParse(id);

  if (!parsedId.success) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
  }

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingLocation(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'LOCATIONS_QUERY_FAILED',
      'We could not delete the location. Please try again later.',
    );
  }

  const existingRows = (await existingResponse.json()) as ExistingLocation[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
  }

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    school_id: `eq.${access.schoolId}`,
  });
  let deleteResponse: Response;

  try {
    deleteResponse = await fetch(
      `${config.url}/rest/v1/locations?${params.toString()}`,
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
      'LOCATIONS_UNAVAILABLE',
      'Campus locations are unavailable right now. Try again shortly.',
    );
  }

  if (!deleteResponse.ok) {
    return apiError(
      502,
      'LOCATION_DELETE_FAILED',
      'We could not delete the location. Please try again later.',
    );
  }

  const deletedRows = (await deleteResponse.json()) as ExistingLocation[];

  if (deletedRows.length === 0) {
    return apiError(
      404,
      'LOCATION_NOT_FOUND',
      'This location was not found in your school.',
    );
  }

  if (existing.photo_public_id) {
    await destroyCloudinaryAsset(
      existing.photo_public_id,
      access.schoolId,
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'location.deleted',
    summary: `Deleted location ${existing.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'location.deleted',
      locationId: existing.id,
    });
  }

  return Response.json(
    {
      deletedId: existing.id,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
