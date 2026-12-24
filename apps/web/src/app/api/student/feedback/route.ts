import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  feedbackSchema,
} from '@/lib/admin/feedback';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type CreatedFeedbackRow = {
  id: string;
  message: string;
  status: string;
  created_at: string;
};

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'FEEDBACK_NOT_CONFIGURED',
      'Feedback is not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  if (!access.facultyId || !access.departmentId) {
    return apiError(
      403,
      'FORBIDDEN_SCOPE',
      'Your account is missing a department scope.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Write a message before sending feedback.',
    );
  }

  const parsed = feedbackSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Write a message before sending feedback.',
    );
  }

  const params = new URLSearchParams({
    select: 'id,message,status,created_at',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/feedback?${params.toString()}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          school_id: access.schoolId,
          faculty_id: access.facultyId,
          department_id: access.departmentId,
          user_id: access.userId,
          message: parsed.data.message,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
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
      'FEEDBACK_WRITE_FAILED',
      'We could not send your feedback. Please try again later.',
    );
  }

  const rows = (await response.json()) as CreatedFeedbackRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'FEEDBACK_WRITE_FAILED',
      'We could not send your feedback. Please try again later.',
    );
  }

  return Response.json(
    {
      feedback: {
        id: row.id,
        message: row.message,
        status: row.status,
        createdAt: row.created_at,
      },
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
