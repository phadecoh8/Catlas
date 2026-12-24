import {
  apiError,
} from '@/lib/api/errors';
import {
  FEEDBACK_SELECT,
  mapFeedback,
  type FeedbackRow,
} from '@/lib/admin/feedback';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  requireFounderApi,
} from '@/lib/founder/route';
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

  const access = await requireFounderApi();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: FEEDBACK_SELECT,
    order: 'created_at.desc,id.desc',
    limit: '100',
  });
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
