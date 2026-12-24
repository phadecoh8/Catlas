import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
  relationName,
  type RelationRow,
} from '@/lib/admin/places';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const ADMIN_ROLES = new Set([
  'school',
  'dean',
  'hod',
  'committee',
  'class_governor',
]);

type BuildingOptionRow = {
  id: string;
  name: string;
};

type LocationOptionRow = {
  id: string;
  name: string;
  category: string | null;
  buildings: RelationRow | RelationRow[] | null;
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

  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return apiError(401, 'UNAUTHENTICATED', 'Sign in to view locations.');
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before viewing locations.',
    );
  }

  if (!ADMIN_ROLES.has(session.user.role) || !session.user.schoolId) {
    return apiError(403, 'FORBIDDEN_ROLE', 'You cannot view locations.');
  }

  const buildingParams = new URLSearchParams({
    select: 'id,name',
    school_id: `eq.${session.user.schoolId}`,
    order: 'name.asc,id.asc',
    limit: '500',
  });
  const locationParams = new URLSearchParams({
    select: 'id,name,category,buildings(name)',
    school_id: `eq.${session.user.schoolId}`,
    order: 'name.asc,id.asc',
    limit: '500',
  });
  let buildingsResponse: Response;
  let locationsResponse: Response;

  try {
    [
      buildingsResponse,
      locationsResponse,
    ] = await Promise.all([
      fetch(
        `${config.url}/rest/v1/buildings?${buildingParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      ),
      fetch(
        `${config.url}/rest/v1/locations?${locationParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      ),
    ]);
  } catch {
    return apiError(
      503,
      'LOCATIONS_UNAVAILABLE',
      'Locations are unavailable right now.',
    );
  }

  if (!buildingsResponse.ok || !locationsResponse.ok) {
    return apiError(
      502,
      'LOCATIONS_QUERY_FAILED',
      'We could not load locations.',
    );
  }

  const buildings = (await buildingsResponse.json()) as BuildingOptionRow[];
  const locations = (await locationsResponse.json()) as LocationOptionRow[];

  return Response.json(
    {
      locations: [
        ...buildings.map((row) => {
          return {
            id: row.id,
            name: row.name,
            category: '',
            kind: 'building',
            buildingName: '',
          };
        }),
        ...locations.map((row) => {
          return {
            id: row.id,
            name: row.name,
            category: row.category?.trim() ?? '',
            kind: 'location',
            buildingName: relationName(row.buildings),
          };
        }),
      ],
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
