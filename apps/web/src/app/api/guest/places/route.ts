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
  loadStudentPlaces,
  studentPlacesFromData,
} from '@/lib/student/places';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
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

  const result = await loadStudentPlaces(
    config,
    access.schoolId,
    {
      visitorOnly: true,
    },
  );

  if (!result.ok) {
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
      'We could not load campus places. Please try again later.',
    );
  }

  return Response.json(
    {
      places: studentPlacesFromData(result.data, {
        visitorOnly: true,
      }),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
