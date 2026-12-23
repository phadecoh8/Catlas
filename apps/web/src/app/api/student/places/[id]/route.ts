import {
  apiError,
} from '@/lib/api/errors';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  loadStudentPlaceDetail,
} from '@/lib/student/places';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  },
) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'PLACES_NOT_CONFIGURED',
      'Campus places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const {
    id,
  } = await context.params;
  const result = await loadStudentPlaceDetail(
    config,
    access.schoolId,
    id,
  );

  if (!result.ok) {
    if (result.error === 'not_found') {
      return apiError(
        404,
        'PLACE_NOT_FOUND',
        'That campus place was not found.',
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
      'We could not load that campus place. Please try again later.',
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
