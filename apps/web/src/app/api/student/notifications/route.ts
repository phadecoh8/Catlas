import {
  apiError,
} from '@/lib/api/errors';
import {
  loadStudentNotifications,
} from '@/lib/student/notifications';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'NOTIFICATIONS_NOT_CONFIGURED',
      'Notifications are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const result = await loadStudentNotifications(config, access.user);

  if (!result.ok) {
    if (result.error === 'missing_scope') {
      return apiError(
        403,
        'FORBIDDEN_SCOPE',
        'Your account is missing a school scope.',
      );
    }

    if (result.error === 'unavailable') {
      return apiError(
        503,
        'NOTIFICATIONS_UNAVAILABLE',
        'Notifications are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'NOTIFICATIONS_QUERY_FAILED',
      'We could not load notifications. Please try again later.',
    );
  }

  return Response.json(
    {
      notifications: result.items,
      unreadCount: result.unreadCount,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
