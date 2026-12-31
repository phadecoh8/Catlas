import {
  apiError,
} from '@/lib/api/errors';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  loadStudentFaculties,
} from '@/lib/student/faculties';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    if (process.env.NODE_ENV === 'development') {
      return Response.json({
        faculties: [],
        departments: [],
      });
    }

    return apiError(
      503,
      'FACULTIES_NOT_CONFIGURED',
      'Faculties are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess('faculties');

  if (!access.ok) {
    return access.response;
  }

  const result = await loadStudentFaculties(config, access.schoolId);

  if (!result.ok) {
    if (result.error === 'unavailable') {
      return apiError(
        503,
        'FACULTIES_UNAVAILABLE',
        'Faculties are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'FACULTIES_QUERY_FAILED',
      'We could not load faculties. Please try again later.',
    );
  }

  return Response.json(result.data, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
