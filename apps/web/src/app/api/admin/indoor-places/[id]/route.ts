import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  adminRestHeaders,
  indoorPlaceInputSchema,
  indoorPlaceUpdateBody,
  mapIndoorPlace,
  placeIdSchema,
  type IndoorPlaceRow,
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

type ExistingIndoorPlace = {
  id: string;
  name: string;
  photo_public_id: string | null;
};

type BuildingOptionRow = {
  id: string;
  name: string | null;
};

async function fetchExistingIndoorPlace(
  config: SupabaseConfig,
  schoolId: string,
  indoorPlaceId: string,
) {
  const params = new URLSearchParams({
    select: 'id,name,photo_public_id',
    id: `eq.${indoorPlaceId}`,
    school_id: `eq.${schoolId}`,
    limit: '1',
  });

  return fetch(
    `${config.url}/rest/v1/indoor_places?${params.toString()}`,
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
      'INDOOR_PLACES_NOT_CONFIGURED',
      'Campus indoor places are not configured yet.',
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
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the indoor place details and try again.',
    );
  }

  const parsed = indoorPlaceInputSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the indoor place details and try again.',
    );
  }

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingIndoorPlace(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'INDOOR_PLACES_UNAVAILABLE',
      'Campus indoor places are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'INDOOR_PLACES_QUERY_FAILED',
      'We could not update the indoor place. Please try again later.',
    );
  }

  const existingRows =
    (await existingResponse.json()) as ExistingIndoorPlace[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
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
      'INDOOR_PLACES_UNAVAILABLE',
      'Campus indoor places are unavailable right now. Try again shortly.',
    );
  }

  if (!buildingResponse.ok) {
    return apiError(
      502,
      'INDOOR_PLACE_UPDATE_FAILED',
      'We could not update the indoor place. Please try again later.',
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
      `${config.url}/rest/v1/indoor_places?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(indoorPlaceUpdateBody(parsed.data)),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'INDOOR_PLACES_UNAVAILABLE',
      'Campus indoor places are unavailable right now. Try again shortly.',
    );
  }

  if (!updateResponse.ok) {
    return apiError(
      502,
      'INDOOR_PLACE_UPDATE_FAILED',
      'We could not update the indoor place. Please try again later.',
    );
  }

  const rows = (await updateResponse.json()) as IndoorPlaceRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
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
    action: 'indoor_place.updated',
    summary: `Updated indoor place ${row.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'indoor_place.updated',
      indoorPlaceId: row.id,
    });
  }

  return Response.json(
    {
      indoorPlace: mapIndoorPlace({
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
      'INDOOR_PLACES_NOT_CONFIGURED',
      'Campus indoor places are not configured yet.',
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
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
    );
  }

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingIndoorPlace(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'INDOOR_PLACES_UNAVAILABLE',
      'Campus indoor places are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'INDOOR_PLACES_QUERY_FAILED',
      'We could not delete the indoor place. Please try again later.',
    );
  }

  const existingRows =
    (await existingResponse.json()) as ExistingIndoorPlace[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
    );
  }

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    school_id: `eq.${access.schoolId}`,
  });
  let deleteResponse: Response;

  try {
    deleteResponse = await fetch(
      `${config.url}/rest/v1/indoor_places?${params.toString()}`,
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
      'INDOOR_PLACES_UNAVAILABLE',
      'Campus indoor places are unavailable right now. Try again shortly.',
    );
  }

  if (!deleteResponse.ok) {
    return apiError(
      502,
      'INDOOR_PLACE_DELETE_FAILED',
      'We could not delete the indoor place. Please try again later.',
    );
  }

  const deletedRows =
    (await deleteResponse.json()) as ExistingIndoorPlace[];

  if (deletedRows.length === 0) {
    return apiError(
      404,
      'INDOOR_PLACE_NOT_FOUND',
      'This indoor place was not found in your school.',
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
    action: 'indoor_place.deleted',
    summary: `Deleted indoor place ${existing.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'indoor_place.deleted',
      indoorPlaceId: existing.id,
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
