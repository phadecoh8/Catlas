import {
  apiError,
} from '@/lib/api/errors';
import {
  feedbackQueryParams,
  mapFeedback,
  resolveFeedbackScope,
  type FeedbackRow,
} from '@/lib/admin/feedback';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'FEEDBACK_NOT_CONFIGURED',
      'Feedback is not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Sign in to view feedback.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before viewing feedback.',
    );
  }

  const scopeResult = resolveFeedbackScope(session.user);

  if (!scopeResult.ok) {
    return apiError(
      scopeResult.status,
      scopeResult.code,
      scopeResult.message,
    );
  }

  const params = feedbackQueryParams(scopeResult.scope);
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/feedback?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'FEEDBACK_UNAVAILABLE',
      'Feedback is unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'FEEDBACK_QUERY_FAILED',
      'We could not load feedback. Please try again later.',
    );
  }

  const rows = (await response.json()) as FeedbackRow[];

  return Response.json(
    {
      feedback: rows.map(mapFeedback),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
