import {
  apiError,
} from '@/lib/api/errors';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  requireGuestPlacesAccess,
} from '@/lib/student/guest-route';
import {
  loadStudentPlaceDetail,
} from '@/lib/student/places';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  },
) {
  const access = requireGuestPlacesAccess(request);

  if (!access.ok) {
    return access.response;
  }

  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'PLACES_NOT_CONFIGURED',
      'Campus places are not configured yet.',
    );
  }

  const {
    id,
  } = await context.params;
  const result = await loadStudentPlaceDetail(
    config,
    access.schoolId,
    id,
    {
      visitorOnly: true,
    },
  );

  if (!result.ok) {
    if (result.error === 'not_found') {
      return apiError(
        404,
        'PLACE_NOT_FOUND',
        'That visitor place was not found.',
      );
    }

    if (result.error === 'unavailable') {
      return apiError(
        503,
        'PLACES_UNAVAILABLE',
        'Campus places are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'PLACES_QUERY_FAILED',
      'We could not load that visitor place. Please try again later.',
    );
  }

  return Response.json(
    {
      detail: result.detail,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
