import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  adminRestHeaders,
  buildingInputSchema,
  buildingUpdateBody,
  mapBuilding,
  placeIdSchema,
  type BuildingRow,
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

type ExistingBuilding = {
  id: string;
  name: string;
  photo_public_id: string | null;
};

type PhotoRow = {
  photo_public_id: string | null;
};

async function fetchChildPhotoIds(
  config: SupabaseConfig,
  schoolId: string,
  table: 'locations' | 'indoor_places',
  buildingId: string,
): Promise<string[]> {
  const params = new URLSearchParams({
    select: 'photo_public_id',
    school_id: `eq.${schoolId}`,
    building_id: `eq.${buildingId}`,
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
      return [];
    }

    const rows = (await response.json()) as PhotoRow[];

    return rows
      .map((row) => row.photo_public_id)
      .filter((photoId): photoId is string => Boolean(photoId));
  } catch {
    return [];
  }
}

async function fetchExistingBuilding(
  config: {
    url: string;
    key: string;
  },
  schoolId: string,
  buildingId: string,
) {
  const params = new URLSearchParams({
    select: 'id,name,photo_public_id',
    id: `eq.${buildingId}`,
    school_id: `eq.${schoolId}`,
    limit: '1',
  });
  const response = await fetch(
    `${config.url}/rest/v1/buildings?${params.toString()}`,
    {
      headers: adminRestHeaders(config),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    },
  );

  return response;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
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

  const {
    id,
  } = await context.params;
  const parsedId = placeIdSchema.safeParse(id);

  if (!parsedId.success) {
    return apiError(
      404,
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
    );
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

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingBuilding(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'BUILDINGS_UNAVAILABLE',
      'Campus buildings are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'BUILDINGS_QUERY_FAILED',
      'We could not update the building. Please try again later.',
    );
  }

  const existingRows = (await existingResponse.json()) as ExistingBuilding[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
    );
  }

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    school_id: `eq.${access.schoolId}`,
  });
  let updateResponse: Response;

  try {
    updateResponse = await fetch(
      `${config.url}/rest/v1/buildings?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(buildingUpdateBody(parsed.data)),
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

  if (!updateResponse.ok) {
    return apiError(
      502,
      'BUILDING_UPDATE_FAILED',
      'We could not update the building. Please try again later.',
    );
  }

  const rows = (await updateResponse.json()) as BuildingRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      404,
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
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
    action: 'building.updated',
    summary: `Updated building ${row.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'building.updated',
      buildingId: row.id,
    });
  }

  return Response.json(
    {
      building: mapBuilding(row),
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
      'BUILDINGS_NOT_CONFIGURED',
      'Campus buildings are not configured yet.',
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
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
    );
  }

  let existingResponse: Response;

  try {
    existingResponse = await fetchExistingBuilding(
      config,
      access.schoolId,
      parsedId.data,
    );
  } catch {
    return apiError(
      503,
      'BUILDINGS_UNAVAILABLE',
      'Campus buildings are unavailable right now. Try again shortly.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'BUILDINGS_QUERY_FAILED',
      'We could not delete the building. Please try again later.',
    );
  }

  const existingRows = (await existingResponse.json()) as ExistingBuilding[];
  const existing = existingRows[0];

  if (!existing) {
    return apiError(
      404,
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
    );
  }

  const photoIds: string[] = [];

  if (existing.photo_public_id) {
    photoIds.push(existing.photo_public_id);
  }

  const locationPhotoIds = await fetchChildPhotoIds(
    config,
    access.schoolId,
    'locations',
    existing.id,
  );

  photoIds.push(...locationPhotoIds);

  const indoorPlacePhotoIds = await fetchChildPhotoIds(
    config,
    access.schoolId,
    'indoor_places',
    existing.id,
  );

  photoIds.push(...indoorPlacePhotoIds);

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    school_id: `eq.${access.schoolId}`,
  });
  let deleteResponse: Response;

  try {
    deleteResponse = await fetch(
      `${config.url}/rest/v1/buildings?${params.toString()}`,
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
      'BUILDINGS_UNAVAILABLE',
      'Campus buildings are unavailable right now. Try again shortly.',
    );
  }

  if (!deleteResponse.ok) {
    return apiError(
      502,
      'BUILDING_DELETE_FAILED',
      'We could not delete the building. Please try again later.',
    );
  }

  const deletedRows = (await deleteResponse.json()) as ExistingBuilding[];

  if (deletedRows.length === 0) {
    return apiError(
      404,
      'BUILDING_NOT_FOUND',
      'This building was not found in your school.',
    );
  }

  for (const photoId of photoIds) {
    await destroyCloudinaryAsset(photoId, access.schoolId);
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'building.deleted',
    summary: `Deleted building ${existing.name}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'building.deleted',
      buildingId: existing.id,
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
