import {
  apiError,
} from '@/lib/api/errors';
import {
  markStudentNotificationsRead,
  notificationReadSchema,
} from '@/lib/student/notifications';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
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

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose notifications to mark as read.',
    );
  }

  const parsed = notificationReadSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose notifications to mark as read.',
    );
  }

  const result = await markStudentNotificationsRead(
    config,
    access.user,
    parsed.data,
  );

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
      'NOTIFICATIONS_UPDATE_FAILED',
      'We could not update notifications. Please try again later.',
    );
  }

  return Response.json(
    {
      marked: result.marked,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
