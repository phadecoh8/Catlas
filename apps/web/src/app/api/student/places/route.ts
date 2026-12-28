import {
  apiError,
} from '@/lib/api/errors';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  loadStudentPlaces,
  studentPlacesFromData,
} from '@/lib/student/places';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    if (process.env.NODE_ENV === 'development') {
      return Response.json({
        places: [],
      });
    }

    return apiError(
      503,
      'PLACES_NOT_CONFIGURED',
      'Campus places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    if (
      process.env.NODE_ENV === 'development'
      && access.response.status === 401
    ) {
      return Response.json({
        places: [],
      });
    }

    return access.response;
  }

  const result = await loadStudentPlaces(config, access.schoolId);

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
      places: studentPlacesFromData(result.data),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
