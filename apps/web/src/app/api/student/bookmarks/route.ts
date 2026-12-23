import {
  apiError,
} from '@/lib/api/errors';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  loadStudentBookmarks,
} from '@/lib/student/bookmarks';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'BOOKMARKS_NOT_CONFIGURED',
      'Saved places are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const result = await loadStudentBookmarks(
    config,
    access.schoolId,
    access.userId,
  );

  if (!result.ok) {
    if (result.error === 'unavailable') {
      return apiError(
        503,
        'BOOKMARKS_UNAVAILABLE',
        'Saved places are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'BOOKMARKS_QUERY_FAILED',
      'We could not load saved places. Please try again later.',
    );
  }

  return Response.json(
    {
      bookmarks: result.bookmarks,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
